import { Injectable } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { assertTenantAccess } from "../common/org-scope.js";
import {
  assertSupportedDialMode,
  isWorkingDay,
  SUPPORTED_DIAL_MODES,
  withinCallingHours,
} from "./campaign-rules.js";
import {
  type CampaignPreflightBlockCode,
  type CampaignPreflightCheck,
  type CampaignPreflightResult,
  campaignPreflightBlocked,
  campaignPreflightOk,
} from "./campaign-preflight.js";

const prisma = new PrismaClient();

const CODE_MESSAGES: Record<CampaignPreflightBlockCode, string> = {
  CAMPAIGN_NOT_FOUND: "Campaign not found",
  SCRIPT_MISSING: "Script not assigned",
  CALLER_ID_MISSING: "Caller ID or DID number not assigned",
  AGENTS_MISSING: "No agents assigned",
  LEADS_MISSING: "No leads in campaign hopper",
  OUTSIDE_CALLING_HOURS: "Outside calling hours",
  OUTSIDE_WORKING_DAYS: "Not a configured working day",
  INVALID_STATE: "Campaign must be ready or paused to start",
  INTEGRATION_MISSING: "Telephony integration (SIP trunk) not assigned",
  DIAL_MODE_UNSUPPORTED: "Dial mode is not supported",
  EMERGENCY_STOP: "Emergency stop is active — resume before starting campaigns",
};

@Injectable()
export class CampaignPreflightService {
  /**
   * Server-enforced checklist before transitioning a campaign to `running`.
   * Returns structured BLOCKED codes — never invents readiness.
   */
  async validateForStart(
    campaignId: string,
    userOrgId: string | null,
    userRole: string,
    now = new Date(),
  ): Promise<CampaignPreflightResult> {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { agents: true },
    });

    if (!campaign) {
      return campaignPreflightBlocked(
        ["CAMPAIGN_NOT_FOUND"],
        [CODE_MESSAGES.CAMPAIGN_NOT_FOUND],
        [
          {
            id: "campaign",
            code: "CAMPAIGN_NOT_FOUND",
            label: "Campaign exists",
            pass: false,
          },
        ],
      );
    }

    assertTenantAccess(userRole, userOrgId, campaign.organizationId);

    const org = await prisma.organization.findUnique({
      where: { id: campaign.organizationId },
      select: { timezone: true, outboundEmergencyStop: true, outboundEmergencyStopReason: true },
    });
    const tz = org?.timezone ?? "Europe/Paris";

    const codes: CampaignPreflightBlockCode[] = [];
    const reasons: string[] = [];
    const checks: CampaignPreflightCheck[] = [];

    const push = (
      id: string,
      code: CampaignPreflightBlockCode,
      label: string,
      pass: boolean,
      reasonOverride?: string,
    ) => {
      checks.push({ id, code: pass ? "OK" : code, label, pass });
      if (!pass) {
        codes.push(code);
        reasons.push(reasonOverride ?? CODE_MESSAGES[code]);
      }
    };

    push(
      "emergency_stop",
      "EMERGENCY_STOP",
      "Emergency stop cleared",
      !org?.outboundEmergencyStop,
      org?.outboundEmergencyStopReason ?? CODE_MESSAGES.EMERGENCY_STOP,
    );

    push("script", "SCRIPT_MISSING", "Script assigned", Boolean(campaign.scriptId));
    push(
      "caller_id",
      "CALLER_ID_MISSING",
      "Caller ID / DID assigned",
      Boolean(campaign.phoneNumberId || campaign.callerIdId),
    );
    push("agents", "AGENTS_MISSING", "Agents assigned", campaign.agents.length > 0);

    const hopperCount = await prisma.dialerHopperEntry.count({ where: { campaignId } });
    push(
      "leads",
      "LEADS_MISSING",
      "Leads in hopper",
      hopperCount > 0 || campaign.leadCount > 0,
    );

    const hoursOk = withinCallingHours(
      campaign.callingHoursStart,
      campaign.callingHoursEnd,
      now,
      tz,
    );
    push(
      "hours",
      "OUTSIDE_CALLING_HOURS",
      "Within calling hours",
      hoursOk,
      hoursOk
        ? undefined
        : `Outside calling hours (${campaign.callingHoursStart}–${campaign.callingHoursEnd})`,
    );

    const daysOk = isWorkingDay(campaign.workingDays, now, tz);
    push("days", "OUTSIDE_WORKING_DAYS", "Working day", daysOk);

    const stateOk = campaign.state === "ready" || campaign.state === "paused";
    push(
      "state",
      "INVALID_STATE",
      "Campaign ready to launch",
      stateOk,
      stateOk ? undefined : `Campaign must be ready or paused (current: ${campaign.state})`,
    );

    let trunkOk = Boolean(campaign.integrationId);
    if (!trunkOk) {
      const orgTrunk = await prisma.integrationConfig.findFirst({
        where: {
          enabled: true,
          category: "sip",
          OR: [{ organizationId: campaign.organizationId }, { organizationId: "" }],
        },
      });
      trunkOk = Boolean(orgTrunk);
    }
    push(
      "integration",
      "INTEGRATION_MISSING",
      "SIP / telephony integration available",
      trunkOk,
    );

    let dialModeOk = true;
    try {
      assertSupportedDialMode(campaign.dialMode);
    } catch {
      dialModeOk = false;
    }
    push(
      "dial_mode",
      "DIAL_MODE_UNSUPPORTED",
      "Supported dial mode",
      dialModeOk,
      dialModeOk
        ? undefined
        : `Dial mode "${campaign.dialMode}" is not supported. Use ${SUPPORTED_DIAL_MODES.join(", ")}.`,
    );

    if (codes.length > 0) {
      return campaignPreflightBlocked([...new Set(codes)], reasons, checks);
    }
    return campaignPreflightOk(checks);
  }
}
