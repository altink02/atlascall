import { Injectable } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { isWorkingDay, withinCallingHours } from "../campaigns/campaign-rules.js";
import {
  mapEligibilityReason,
  preDialBlocked,
  preDialOk,
  type PreDialBlockCode,
  type PreDialPath,
  type PreDialResult,
} from "../telephony/pre-dial.js";
import { ComplianceService } from "./compliance.service.js";

const prisma = new PrismaClient();

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (phone.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("33")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+33${digits.slice(1)}`;
  return `+${digits}`;
}

export type PreDialGateInput = {
  path: PreDialPath;
  organizationId: string | null;
  userRole: string;
  destination: string;
  telephonyHealthy: boolean;
  agentId?: string;
  leadId?: string;
  campaignId?: string;
};

/**
 * Single outbound gate for dialer, lead dial, and free/test dials.
 * When leadId + campaignId are present, full compliance runs regardless of path.
 * Free/test without lead context: DNC + telephony health only (honest partial gate).
 */
@Injectable()
export class PreDialGateService {
  constructor(private readonly compliance: ComplianceService) {}

  async evaluate(input: PreDialGateInput): Promise<PreDialResult> {
    const path = input.path;

    if (!input.telephonyHealthy) {
      return preDialBlocked(
        path,
        "TELEPHONY_UNHEALTHY",
        "Telephony provider is unhealthy or unavailable.",
      );
    }

    if (input.organizationId) {
      const org = await prisma.organization.findUnique({
        where: { id: input.organizationId },
      });
      if (!org) {
        return preDialBlocked(path, "ORG_SUSPENDED", "Organization not found.");
      }
      if (org.status === "suspended" || org.status === "archived" || org.manualSuspend) {
        return preDialBlocked(
          path,
          "ORG_SUSPENDED",
          "Organization is suspended; outbound dialing is blocked.",
        );
      }
      if (org.outboundEmergencyStop) {
        return preDialBlocked(
          path,
          "EMERGENCY_STOP",
          org.outboundEmergencyStopReason ||
            "Emergency stop is active — new outbound dialing is frozen.",
        );
      }

      const phoneNormalized = normalizePhone(input.destination);
      const suppressed = await this.compliance.isSuppressed(
        input.organizationId,
        phoneNormalized,
      );
      if (suppressed) {
        return preDialBlocked(
          path,
          "DNC_SUPPRESSED",
          "Number is on the Do Not Call / suppression list.",
        );
      }
    }

    if (input.leadId && input.campaignId && input.organizationId) {
      const eligibility = await this.compliance.checkEligibility(
        input.organizationId,
        input.userRole,
        {
          leadId: input.leadId,
          campaignId: input.campaignId,
          ...(input.agentId ? { agentId: input.agentId } : {}),
        },
        input.telephonyHealthy,
      );

      if (eligibility.decision === "BLOCKED") {
        const codes = eligibility.reasons.map(mapEligibilityReason);
        const primary = codes[0] ?? "COMPLIANCE_BLOCKED";
        return {
          ok: false,
          path,
          code: primary,
          codes,
          message: `Outbound blocked: ${eligibility.reasons.join(", ")}`,
          reasons: eligibility.reasons,
        };
      }

      const schedule = await this.checkCampaignSchedule(
        path,
        input.campaignId,
        input.organizationId,
        input.agentId,
        input.userRole,
      );
      if (!schedule.ok) return schedule;

      return preDialOk(path);
    }

    if (input.campaignId) {
      const schedule = await this.checkCampaignSchedule(
        path,
        input.campaignId,
        input.organizationId,
        input.agentId,
        input.userRole,
      );
      if (!schedule.ok) return schedule;
      return preDialOk(path);
    }

    if (path === "free_test") {
      return preDialOk(path, [
        "Consent and attempt limits were not evaluated (no lead/campaign on free test dial).",
      ]);
    }

    if (path === "lead_manual" && !input.campaignId) {
      return preDialOk(path, [
        "Campaign schedule not evaluated (manual dial without campaignId).",
      ]);
    }

    return preDialOk(path);
  }

  private async checkCampaignSchedule(
    path: PreDialPath,
    campaignId: string,
    organizationId: string | null,
    agentId?: string,
    userRole?: string,
  ): Promise<PreDialResult> {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { agents: { select: { agentId: true } } },
    });
    if (!campaign) {
      return preDialBlocked(path, "CAMPAIGN_DISABLED", "Campaign not found.");
    }
    if (organizationId && campaign.organizationId !== organizationId) {
      return preDialBlocked(
        path,
        "CAMPAIGN_DISABLED",
        "Campaign does not belong to this organization.",
      );
    }
    if (campaign.state !== "running" && campaign.state !== "testing") {
      return preDialBlocked(
        path,
        "CAMPAIGN_NOT_RUNNING",
        `Campaign is ${campaign.state}; outbound dialing requires running or testing.`,
      );
    }

    const org = organizationId
      ? await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { timezone: true },
        })
      : null;
    const tz = org?.timezone ?? "Europe/Paris";
    const now = new Date();

    if (!withinCallingHours(campaign.callingHoursStart, campaign.callingHoursEnd, now, tz)) {
      return preDialBlocked(
        path,
        "OUTSIDE_CALLING_HOURS",
        `Outside campaign calling hours (${campaign.callingHoursStart}–${campaign.callingHoursEnd}).`,
      );
    }
    if (!isWorkingDay(campaign.workingDays, now, tz)) {
      return preDialBlocked(
        path,
        "OUTSIDE_WORKING_DAYS",
        "Today is not a configured working day for this campaign.",
      );
    }

    // Platform admins may live-test any campaign without being on the agent roster.
    if (
      agentId &&
      campaign.agents.length > 0 &&
      userRole !== "PLATFORM_SUPER_ADMIN"
    ) {
      const assigned = campaign.agents.some((a) => a.agentId === agentId);
      if (!assigned) {
        return preDialBlocked(
          path,
          "AGENT_NOT_AUTHORIZED",
          "Agent is not assigned to this campaign.",
        );
      }
    }

    return preDialOk(path);
  }

  assertAllowed(result: PreDialResult): asserts result is Extract<PreDialResult, { ok: true }> {
    if (!result.ok) {
      const err = new Error(result.message) as Error & {
        code: PreDialBlockCode;
        codes: PreDialBlockCode[];
      };
      err.code = result.code;
      err.codes = result.codes;
      throw err;
    }
  }
}
