import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional, BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  CommPeakProvider,
  DidHubApiClient,
  MockTelephonyProvider,
  UnconfiguredTelephonyProvider,
  classifyTelephonyFailure,
  createTelephonyProvider,
  loadSipProviderConfig,
  type MakeCallResult,
  type SipCallPhase,
  type SipTrunkProvider,
  type TelephonyDiagnostic,
  type TelephonyProvider,
} from "@atlascall/telephony";
import { quoteCallCharge } from "@atlascall/billing";
import { IntegrationsService } from "../integrations/integrations.service.js";
import { EntitlementService } from "../billing/entitlement.service.js";
import { WalletService } from "../wallet/wallet.service.js";
import { WebhooksService } from "../webhooks/webhooks.service.js";
import { isWorkingDay, withinCallingHours } from "../campaigns/campaign-rules.js";
import { resolveCampaignScriptVersion } from "../scripts/script-version.js";

const prisma = new PrismaClient();

/** Seeded demo numbers — never use as live CommPeak From / Allowed Caller ID. */
const DEMO_CLI_E164 = new Set(["+33158990001", "+33000000000"]);

function normalizeE164Phone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const compact = raw.trim().replace(/[\s()-]/g, "");
  if (!compact) return null;
  const normalized = compact.startsWith("+")
    ? compact
    : `+${compact.replace(/\D/g, "")}`;
  return /^\+[1-9]\d{6,14}$/.test(normalized) ? normalized : null;
}

function isLiveCallerId(e164: string | null | undefined): boolean {
  const normalized = normalizeE164Phone(e164);
  if (!normalized) return false;
  if (DEMO_CLI_E164.has(normalized)) return false;
  // SIP usernames are not phone CLIs
  if (normalized === process.env.SIP_USERNAME?.trim()) return false;
  if (normalized.replace(/^\+/, "") === process.env.SIP_USERNAME?.trim()) return false;
  return true;
}

/** Env SIP_CALLER_ID only — never hardcode a test destination as From. */
function resolveDefaultCallerId(): string | null {
  const envCli = (process.env.SIP_CALLER_ID ?? "").trim();
  if (!isLiveCallerId(envCli)) return null;
  return normalizeE164Phone(envCli);
}

/** Destination ≠ CLI. Using the same E.164 as From and To often yields CommPeak SIP 503. */
function resolveOutboundCallerId(
  requested: string | null | undefined,
  destination: string,
): string | null {
  const dest = normalizeE164Phone(destination);
  let callerId = isLiveCallerId(requested) ? normalizeE164Phone(requested) : null;
  if (!callerId) callerId = resolveDefaultCallerId();
  if (callerId && dest && callerId === dest) {
    console.warn(
      `[telephony] refusing From=To (${callerId}); omitting phone CLI so CommPeak SIP-account default applies`,
    );
    return null;
  }
  return callerId;
}


export type OutboundCallInput = {
  destination: string;
  /** Reuse an existing Call row (dialer provisional) — one id end-to-end. */
  callId?: string | undefined;
  idempotencyKey?: string | undefined;
  integrationId?: string | undefined;
  organizationId?: string | null | undefined;
  agentId?: string | null | undefined;
  /** Omit or null → env SIP_CALLER_ID if set and ≠ destination; else CommPeak account default. */
  callerId?: string | null | undefined;
  leadId?: string | null | undefined;
  campaignId?: string | null | undefined;
  /** When PLATFORM_SUPER_ADMIN, campaign agent roster is not required. */
  userRole?: string | null | undefined;
};

export type OutboundCallResult = {
  callId: string;
  providerCallId: string;
  status: string;
  provider: string;
  integrationId: string | null;
  requestId: string;
  detail?: string;
  diagnostic?: TelephonyDiagnostic;
};

@Injectable()
export class TelephonyService implements OnModuleInit, OnModuleDestroy {
  /** Default boot provider (env) — used when no integrationId selected. */
  readonly provider: TelephonyProvider;
  readonly mode: string;
  private readonly defaultSip: SipTrunkProvider | null;
  private readonly live = new Map<string, { provider: TelephonyProvider; sip?: SipTrunkProvider }>();

  constructor(
    @Optional() @Inject(IntegrationsService) private readonly integrations?: IntegrationsService,
    @Optional() @Inject(EntitlementService) private readonly entitlements?: EntitlementService,
    @Optional() @Inject(WalletService) private readonly wallets?: WalletService,
    @Optional() @Inject(WebhooksService) private readonly webhooks?: WebhooksService,
  ) {
    const kind = (process.env.SIP_PROVIDER ?? process.env.TELEPHONY_PROVIDER ?? "")
      .trim()
      .toLowerCase();
    const allowMock =
      process.env.ALLOW_MOCK_TELEPHONY === "true" ||
      (process.env.NODE_ENV !== "production" && kind === "mock");

    try {
      if (kind === "commpeak" || kind === "didhub" || kind === "generic_sip" || kind === "sip.didhub") {
        const cfg = loadSipProviderConfig(process.env);
        if (!cfg) throw new Error("SIP config incomplete");
        const trunk = new CommPeakProvider(cfg);
        this.provider = trunk;
        this.defaultSip = trunk;
        this.mode =
          kind === "generic_sip" ? "generic_sip" : kind === "didhub" || kind === "sip.didhub" ? "didhub" : "commpeak";
        console.log(`Telephony: default SIP provider=${this.mode} (${cfg.domain})`);
      } else if (kind === "twilio") {
        if (!process.env.API_PUBLIC_URL?.trim() && process.env.RENDER_EXTERNAL_URL?.trim()) {
          process.env.API_PUBLIC_URL = process.env.RENDER_EXTERNAL_URL.trim().replace(/\/$/, "");
        }
        const twimlUrl = process.env.TWILIO_TWIML_URL?.trim();
        const twilio = {
          accountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
          authToken: process.env.TWILIO_AUTH_TOKEN ?? "",
          fromNumber: process.env.TWILIO_FROM_NUMBER ?? "",
        } as {
          accountSid: string;
          authToken: string;
          fromNumber: string;
          twimlUrl?: string;
        };
        if (!twilio.fromNumber) {
          throw new Error("TWILIO_FROM_NUMBER required");
        }
        if (twimlUrl) twilio.twimlUrl = twimlUrl;
        this.provider = createTelephonyProvider({
          type: "twilio",
          twilio,
          allowMock: false,
        });
        this.defaultSip = null;
        this.mode = "twilio";
      } else if (kind === "mock" && allowMock) {
        this.provider = new MockTelephonyProvider();
        this.defaultSip = null;
        this.mode = "mock";
        console.warn("Telephony: MOCK provider active (lab/demo only)");
      } else {
        this.provider = new UnconfiguredTelephonyProvider();
        this.defaultSip = null;
        this.mode = "unconfigured";
        console.warn(
          "Telephony: NOT CONFIGURED — set SIP_PROVIDER=didhub|commpeak (or twilio). Mock disabled unless ALLOW_MOCK_TELEPHONY=true.",
        );
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (allowMock && process.env.NODE_ENV !== "production") {
        console.warn(`Telephony boot fallback to mock (${msg})`);
        this.provider = new MockTelephonyProvider();
        this.defaultSip = null;
        this.mode = "mock";
      } else {
        console.error(`Telephony boot FAILED — unconfigured (${msg})`);
        this.provider = new UnconfiguredTelephonyProvider();
        this.defaultSip = null;
        this.mode = "unconfigured";
      }
    }
  }

  isLive(): boolean {
    return this.mode !== "mock" && this.mode !== "unconfigured" && this.provider.name !== "mock";
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.provider.connect();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`Telephony connect deferred (${msg})`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.provider.disconnect().catch(() => undefined);
  }

  private resolveFromIntegration(row: {
    id: string;
    definitionId?: string;
    settings: Record<string, string | boolean>;
    secrets: Record<string, string>;
  }): { provider: TelephonyProvider; sip?: SipTrunkProvider; name: string } {
    const defId = row.definitionId || row.id;
    const type = defId.includes("twilio")
      ? "twilio"
      : defId.includes("commpeak")
        ? "commpeak"
        : defId.includes("carrier") || defId.startsWith("sip.")
          ? "generic_sip"
          : "mock";

    if (type === "twilio") {
      return {
        provider: createTelephonyProvider({
          type: "twilio",
          twilio: {
            accountSid: String(row.secrets.accountSid ?? row.secrets.apiKey ?? ""),
            authToken: String(row.secrets.authToken ?? row.secrets.apiKey ?? ""),
            fromNumber: String(row.settings.defaultFrom ?? row.settings.callerId ?? ""),
          },
        }),
        name: "twilio",
      };
    }

    if (type === "commpeak" || type === "generic_sip") {
      const sip = {
        provider: type,
        username: String(row.settings.username ?? row.secrets.username ?? ""),
        password: String(row.secrets.password ?? ""),
        domain: String(row.settings.domain ?? "sip.commpeak.com"),
        port: Number(row.settings.port ?? 5060),
        transport: String(row.settings.transport ?? process.env.SIP_TRANSPORT ?? "tcp") as "udp" | "tcp" | "tls" | "wss",
        channelLimit: Number(row.settings.channelLimit ?? process.env.SIP_CHANNEL_LIMIT ?? 1),
        callerId: String(row.settings.callerId ?? row.settings.defaultFrom ?? process.env.SIP_CALLER_ID ?? ""),
        wsUrl: String(row.settings.wsUrl ?? ""),
      };
      const trunk = new CommPeakProvider(sip);
      return { provider: trunk, sip: trunk, name: type };
    }

    // Unknown integration types never silently mock — opt-in only.
    const allowMock = process.env.ALLOW_MOCK_TELEPHONY === "true";
    return {
      provider: allowMock ? new MockTelephonyProvider() : new UnconfiguredTelephonyProvider(),
      name: allowMock ? "mock" : "unconfigured",
    };
  }

  /** Create or reuse Call row so dialer + telephony share one id. */
  private async upsertCallRow(args: {
    callId?: string | undefined;
    destination: string;
    status: string;
    providerName: string;
    requestId: string;
    organizationId?: string | null | undefined;
    agentId?: string | null | undefined;
    leadId?: string | null | undefined;
    campaignId?: string | null | undefined;
    callerId?: string | null | undefined;
    integrationId?: string | null | undefined;
    rateId?: string | null | undefined;
    scriptVersion?: string | null | undefined;
    diagnosticJson?: unknown;
    endedAt?: Date | null | undefined;
    chargeStatus?: string | undefined;
  }) {
    const data: Record<string, unknown> = {
      toNumber: args.destination,
      status: args.status,
      provider: args.providerName,
      requestId: args.requestId,
      chargeStatus: args.chargeStatus ?? "none",
    };
    if (args.rateId) data.rateId = args.rateId;
    if (args.organizationId) data.organizationId = args.organizationId;
    if (args.agentId) data.agentId = args.agentId;
    if (args.leadId) data.leadId = args.leadId;
    if (args.campaignId) data.campaignId = args.campaignId;
    if (args.callerId) data.fromNumber = args.callerId;
    if (args.integrationId) data.integrationId = args.integrationId;
    if (args.scriptVersion) data.scriptVersion = args.scriptVersion;
    if (args.diagnosticJson !== undefined) data.diagnosticJson = args.diagnosticJson;
    if (args.endedAt) data.endedAt = args.endedAt;

    if (args.callId) {
      return prisma.call.update({
        where: { id: args.callId },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: data as any,
      });
    }
    return prisma.call.create({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: data as any,
    });
  }

  async placeOutbound(input: OutboundCallInput): Promise<OutboundCallResult> {
    const requestId = input.idempotencyKey ?? randomUUID();
    let provider = this.provider;
    let sip = this.defaultSip;
    let providerName = this.provider.name;
    let integrationId = input.integrationId ?? null;
    let callerId = input.callerId ?? null;

    // Platform admins often have no org — use env SIP_CALLER_ID only (never a hardcoded test dest).
    if (!callerId && !input.organizationId) {
      callerId = resolveDefaultCallerId();
    }


    // Per-user defaults when the request did not pin trunk/CLI (campaign pins applied below still win).
    if (input.agentId && input.organizationId && (!integrationId || !callerId)) {
      try {
        const assignment = await prisma.userTelephonyAssignment.findUnique({
          where: { userId: input.agentId },
        });
        if (assignment && assignment.organizationId === input.organizationId) {
          if (!integrationId && assignment.integrationId) {
            integrationId = assignment.integrationId;
          }
          if (!callerId && assignment.callerIdId) {
            const cli = await prisma.callerId.findFirst({
              where: {
                id: assignment.callerIdId,
                organizationId: input.organizationId,
                enabled: true,
              },
            });
            if (cli && isLiveCallerId(cli.e164)) callerId = cli.e164;
          }
        }
      } catch {
        /* assignment table may not exist until migrate — ignore */
      }
    }

    // Prefer durable UI-saved SIP when the request did not pin a trunk.
    if (!integrationId) {
      const stored = this.resolveStoredSip(null);
      if (stored) {
        integrationId = stored.integrationId;
        provider = stored.provider;
        sip = stored.sip ?? null;
        providerName = stored.name;
      }
    }

    // Org defaults when still unset: preferred Caller ID + org SIP trunk (else platform-global SIP).
    if (input.organizationId && (!integrationId || !callerId)) {
      try {
        if (!callerId) {
          const candidates = await prisma.callerId.findMany({
            where: { organizationId: input.organizationId, enabled: true },
            orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          });
          const defCli = candidates.find((c) => isLiveCallerId(c.e164));
          if (defCli) callerId = defCli.e164;
        }
        if (!integrationId) {
          const orgTrunk = await prisma.integrationConfig.findFirst({
            where: {
              enabled: true,
              category: "sip",
              organizationId: input.organizationId,
            },
            orderBy: { updatedAt: "desc" },
          });
          const globalTrunk = orgTrunk
            ? null
            : await prisma.integrationConfig.findFirst({
                where: { enabled: true, category: "sip", organizationId: "" },
                orderBy: { updatedAt: "desc" },
              });
          const pick = orgTrunk ?? globalTrunk;
          if (pick) integrationId = pick.id;
        }
      } catch {
        /* ignore if tables unavailable */
      }
    }

    if (input.idempotencyKey) {
      const existing = await prisma.call.findFirst({
        where: { requestId: input.idempotencyKey },
        orderBy: { startedAt: "desc" },
      });
      if (existing) return this.fromCallRow(existing, requestId);
    }

    // DNC / suppression — block before any billable SIP attempt.
    if (input.organizationId) {
      const digits = input.destination.replace(/\D/g, "");
      const phoneNormalized = input.destination.startsWith("+")
        ? `+${digits}`
        : digits.startsWith("33")
          ? `+${digits}`
          : digits.startsWith("0") && digits.length === 10
            ? `+33${digits.slice(1)}`
            : `+${digits}`;
      const now = new Date();
      const suppressed = await prisma.suppressionEntry.findFirst({
        where: {
          organizationId: input.organizationId,
          phoneNormalized,
          OR: [{ permanent: true }, { expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });
      if (suppressed) {
        const message = `Number is on the Do Not Call / suppression list (${suppressed.reason}).`;
        const diagnostic = classifyTelephonyFailure(message);
        diagnostic.requestId = requestId;
        diagnostic.provider = providerName;
        try {
          await prisma.auditLog.create({
            data: {
              userId: input.agentId ?? "system",
              userEmail: "system",
              organizationId: input.organizationId,
              action: "CALL_BLOCKED_DNC",
              entityType: "Call",
              entityId: requestId,
              details: { destination: input.destination, reason: suppressed.reason },
            },
          });
        } catch {
          /* ignore */
        }
        const call = await this.upsertCallRow({
          destination: input.destination,
          status: "failed",
          providerName,
          requestId,
          organizationId: input.organizationId,
          diagnosticJson: diagnostic,
          endedAt: new Date(),
          ...(input.callId ? { callId: input.callId } : {}),
          ...(input.agentId ? { agentId: input.agentId } : {}),
          ...(input.leadId ? { leadId: input.leadId } : {}),
          ...(input.campaignId ? { campaignId: input.campaignId } : {}),
          ...(integrationId ? { integrationId } : {}),
        });
        await prisma.callEvent.create({
          data: { callId: call.id, phase: "failed", detail: message },
        });
        return {
          callId: call.id,
          providerCallId: call.id,
          status: "failed",
          provider: providerName,
          integrationId,
          requestId,
          detail: message,
          diagnostic,
        };
      }
    }

    // Campaign assignment + schedule gates (server-enforced).
    if (input.campaignId) {
      const campaign = await prisma.campaign.findUnique({
        where: { id: input.campaignId },
        include: { agents: { select: { agentId: true } } },
      });
      if (!campaign) {
        throw new BadRequestException({ code: "CAMPAIGN_NOT_FOUND", message: "Campaign not found." });
      }
      if (input.organizationId && campaign.organizationId !== input.organizationId) {
        throw new BadRequestException({
          code: "CAMPAIGN_TENANT_MISMATCH",
          message: "Campaign does not belong to this organization.",
        });
      }
      if (campaign.state !== "running" && campaign.state !== "testing") {
        throw new BadRequestException({
          code: "CAMPAIGN_NOT_ACTIVE",
          message: `Campaign is ${campaign.state}; outbound dialing requires running or testing.`,
        });
      }
      if (
        input.agentId &&
        campaign.agents.length > 0 &&
        input.userRole !== "PLATFORM_SUPER_ADMIN"
      ) {
        const assigned = campaign.agents.some((a) => a.agentId === input.agentId);
        if (!assigned) {
          throw new BadRequestException({
            code: "CAMPAIGN_NOT_ASSIGNED",
            message: "Agent is not assigned to this campaign.",
          });
        }
      }
      if (!withinCallingHours(campaign.callingHoursStart, campaign.callingHoursEnd)) {
        throw new BadRequestException({
          code: "OUTSIDE_CALLING_HOURS",
          message: `Outside campaign calling hours (${campaign.callingHoursStart}–${campaign.callingHoursEnd}).`,
        });
      }
      if (!isWorkingDay(campaign.workingDays)) {
        throw new BadRequestException({
          code: "OUTSIDE_WORKING_DAYS",
          message: "Today is not a configured working day for this campaign.",
        });
      }
    }

    if (input.organizationId && callerId) {
      const authorizedCallerId = await prisma.callerId.findFirst({
        where: {
          organizationId: input.organizationId,
          e164: callerId,
          enabled: true,
        },
      });
      if (!authorizedCallerId) {
        const diagnostic = classifyTelephonyFailure(
          `Caller ID ${callerId} is not enabled for this organization`,
        );
        diagnostic.requestId = requestId;
        if (integrationId) diagnostic.integrationId = integrationId;
        diagnostic.provider = providerName;
        const call = await this.upsertCallRow({
          destination: input.destination,
          status: "failed",
          providerName,
          requestId,
          organizationId: input.organizationId,
          callerId,
          diagnosticJson: diagnostic,
          endedAt: new Date(),
          ...(input.callId ? { callId: input.callId } : {}),
          ...(input.agentId ? { agentId: input.agentId } : {}),
          ...(input.leadId ? { leadId: input.leadId } : {}),
          ...(input.campaignId ? { campaignId: input.campaignId } : {}),
          ...(integrationId ? { integrationId } : {}),
        });
        await prisma.callEvent.create({
          data: { callId: call.id, phase: "failed", detail: diagnostic.message },
        });
        return {
          callId: call.id,
          providerCallId: call.id,
          status: "failed",
          provider: providerName,
          integrationId,
          requestId,
          detail: diagnostic.message,
          diagnostic,
        };
      }
    }

    // Never send seeded demo CLIs on a live CommPeak trunk.
    // Never From=To (common misconfig when test destination was hardcoded as default CLI).
    // Prefer SIP_CALLER_ID when it is a real Allowed CLI distinct from destination.
    // Docs: https://docs.commpeak.com/docs/configuring-sip-accounts
    callerId = resolveOutboundCallerId(callerId, input.destination);

    let estimatedCents = 0;
    let rateId: string | null = null;
    if (input.organizationId && this.entitlements && this.wallets) {
      try {
        const concurrent = await this.entitlements.getQuota(input.organizationId, "concurrent_calls");
        if (!concurrent.unlimited && concurrent.used >= concurrent.limit) {
          throw new BadRequestException({
            code: "CONCURRENCY_LIMIT",
            message: `Concurrent call limit reached (${concurrent.used}/${concurrent.limit}).`,
          });
        }
        const estimate = await this.entitlements.estimateMinimumChargeCents(input.destination);
        estimatedCents = estimate.estimatedCents;
        rateId = estimate.rate.rateId;
        // Soft pre-check — reserve after call row exists for referenceId
        const wallet = await this.wallets.getWallet(input.organizationId);
        const org = wallet.organization;
        const { assertOrgOperableMutation } = await import("../common/org-operable.js");
        assertOrgOperableMutation(org);
        const available = wallet.availableCents;
        const need = Math.max(estimatedCents, org?.minBalanceCents ?? 0);
        if (
          (org?.billingMode === "pay_per_use" || org?.billingMode === "hybrid" || org?.billingMode === "prepaid") &&
          available + (org?.creditLimitCents ?? 0) < need
        ) {
          throw new BadRequestException({
            code: "INSUFFICIENT_BALANCE",
            message: `Insufficient balance. Estimated minimum call charge is €${(need / 100).toFixed(2)}; available balance is €${(available / 100).toFixed(2)}.`,
          });
        }
        await this.wallets.assertSpendLimits(input.organizationId, Math.max(estimatedCents, 0));
      } catch (e) {
        if (e instanceof BadRequestException) {
          const body = e.getResponse() as { message?: string; code?: string };
          const message =
            typeof body === "object" && body?.message
              ? body.message
              : e.message;
          const diagnostic = classifyTelephonyFailure(message);
          diagnostic.requestId = requestId;
          diagnostic.provider = providerName;
          try {
            await prisma.auditLog.create({
              data: {
                userId: input.agentId ?? "system",
                userEmail: "system",
                organizationId: input.organizationId,
                action: "CALL_BLOCKED",
                entityType: "Call",
                entityId: requestId,
                details: { reason: message, destination: input.destination },
              },
            });
          } catch {
            /* ignore */
          }
          return {
            callId: requestId,
            providerCallId: requestId,
            status: "failed",
            provider: providerName,
            integrationId,
            requestId,
            detail: message,
            diagnostic,
          };
        }
        throw e;
      }
    }

    if (integrationId && this.integrations) {
      const store = this.integrations.getStore();
      const trunkOrg = store.getOrganizationId(integrationId);
      if (
        input.organizationId &&
        trunkOrg &&
        trunkOrg !== "" &&
        trunkOrg !== input.organizationId
      ) {
        throw new BadRequestException({
          code: "INTEGRATION_TENANT_MISMATCH",
          message: "Selected trunk does not belong to this organization.",
        });
      }
      const pub = store.getPublic(integrationId);
      const password = store.revealSecret(integrationId, "password")
        ?? store.revealSecret(integrationId, "apiKey")
        ?? store.revealSecret(integrationId, "authToken")
        ?? "";
      const resolved = this.resolveFromIntegration({
        id: integrationId,
        definitionId: pub.definitionId,
        settings: pub.settings,
        secrets: { password },
      });
      provider = resolved.provider;
      sip = resolved.sip ?? null;
      providerName = resolved.name;
    }

    const scriptVersion = await resolveCampaignScriptVersion(input.campaignId);
    const callRow = await this.upsertCallRow({
      destination: input.destination,
      status: "initiated",
      providerName,
      requestId,
      ...(input.callId ? { callId: input.callId } : {}),
      ...(input.organizationId ? { organizationId: input.organizationId } : {}),
      ...(input.agentId ? { agentId: input.agentId } : {}),
      ...(input.leadId ? { leadId: input.leadId } : {}),
      ...(input.campaignId ? { campaignId: input.campaignId } : {}),
      ...(callerId ? { callerId } : {}),
      ...(integrationId ? { integrationId } : {}),
      ...(rateId ? { rateId } : {}),
      ...(scriptVersion ? { scriptVersion } : {}),
    });
    await prisma.callEvent.create({
      data: { callId: callRow.id, phase: "initiating", detail: `requestId=${requestId}` },
    });
    if (scriptVersion) {
      await prisma.callEvent
        .create({
          data: { callId: callRow.id, phase: "script_attached", detail: scriptVersion },
        })
        .catch(() => undefined);
    }

    if (input.organizationId && this.wallets && estimatedCents > 0) {
      const org = await prisma.organization.findUnique({
        where: { id: input.organizationId },
        select: { billingMode: true },
      });
      if (org && org.billingMode !== "subscription") {
        try {
          const reserved = await this.wallets.reserveForCall({
            organizationId: input.organizationId,
            callId: callRow.id,
            estimatedCents,
            ...(input.agentId ? { actorId: input.agentId } : {}),
          });
          if (reserved.reservationTxnId) {
            await prisma.call.update({
              where: { id: callRow.id },
              data: {
                chargeStatus: "reserved",
                reservationTxnId: reserved.reservationTxnId,
              },
            });
          }
        } catch (e) {
          const message =
            e instanceof BadRequestException
              ? String((e.getResponse() as { message?: string })?.message ?? e.message)
              : e instanceof Error
                ? e.message
                : String(e);
          await prisma.call.update({
            where: { id: callRow.id },
            data: {
              status: "failed",
              endedAt: new Date(),
              chargeStatus: "failed",
              diagnosticJson: classifyTelephonyFailure(message),
            },
          });
          return {
            callId: callRow.id,
            providerCallId: callRow.id,
            status: "failed",
            provider: providerName,
            integrationId,
            requestId,
            detail: message,
            diagnostic: classifyTelephonyFailure(message),
          };
        }
      }
    }

    const tracked = { provider, ...(sip ? { sip } : {}) };
    this.live.set(callRow.id, tracked);

    // Fail fast when the trunk cannot register — never pretend the phone is ringing.
    try {
      await Promise.race([
        (async () => {
          await provider.connect({ strict: true });
          if (sip) {
            const health = await provider.healthCheck();
            if (health.status === "unhealthy") {
              await sip.register();
            }
          } else {
            const health = await provider.healthCheck();
            if (health.status === "unhealthy") {
              throw new Error(health.details ?? "TELEPHONY_UNHEALTHY");
            }
          }
        })(),
        new Promise<never>((_, reject) => {
          setTimeout(
            () =>
              reject(
                new Error(
                  "SIP_TIMEOUT: registration timed out — Render/cloud hosts often block UDP SIP. Set SIP_TRANSPORT=tcp on the API or use a host with SIP UDP egress.",
                ),
              ),
            14_000,
          );
        }),
      ]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await this.failOutbound(callRow.id, requestId, integrationId, providerName, msg);
      return {
        callId: callRow.id,
        providerCallId: callRow.id,
        status: "failed",
        detail: msg,
        provider: providerName,
        integrationId,
        requestId,
        diagnostic: classifyTelephonyFailure(msg),
      };
    }

    // SIP INVITE can still take tens of seconds. Do not hold the HTTP
    // response — proxies (Render/Vercel) drop it and the client sees an empty 5xx.
    void this.completeOutbound({
      callId: callRow.id,
      destination: input.destination,
      requestId,
      integrationId,
      providerName,
      provider,
      sip,
      agentId: input.agentId ?? "system",
      leadId: input.leadId ?? "manual",
      campaignId: input.campaignId ?? "manual",
      callerId: callerId ?? null,
    }).catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[telephony] background outbound failed callId=${callRow.id} ${msg}`);
    });

    void this.webhooks
      ?.dispatch({
        organizationId: input.organizationId ?? null,
        event: "call.started",
        payload: {
          callId: callRow.id,
          destination: input.destination,
          fromNumber: callerId ?? null,
          provider: providerName,
        },
        idempotencyKey: `call.started:${callRow.id}`,
      })
      .catch(() => undefined);

    return {
      callId: callRow.id,
      providerCallId: callRow.id,
      status: "initiating",
      provider: providerName,
      integrationId,
      requestId,
    };
  }

  private fromCallRow(
    row: {
      id: string;
      status: string;
      provider: string | null;
      integrationId: string | null;
      providerCallId: string | null;
      requestId: string | null;
      diagnosticJson: unknown;
    },
    requestId: string,
  ): OutboundCallResult {
    const diagnostic =
      row.diagnosticJson && typeof row.diagnosticJson === "object"
        ? (row.diagnosticJson as TelephonyDiagnostic)
        : undefined;
    const status = row.status === "initiated" ? "initiating" : row.status;
    return {
      callId: row.id,
      providerCallId: row.providerCallId ?? row.id,
      status,
      provider: row.provider ?? this.provider.name,
      integrationId: row.integrationId,
      requestId: row.requestId ?? requestId,
      ...(diagnostic ? { detail: diagnostic.message, diagnostic } : {}),
    };
  }

  private async completeOutbound(args: {
    callId: string;
    destination: string;
    requestId: string;
    integrationId: string | null;
    providerName: string;
    provider: TelephonyProvider;
    sip: SipTrunkProvider | null;
    agentId: string;
    leadId: string;
    campaignId: string;
    callerId: string | null;
  }): Promise<void> {
    const { callId, requestId, integrationId, providerName, provider, sip } = args;
    try {
      try {
        await provider.connect();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await this.failOutbound(callId, requestId, integrationId, providerName, msg);
        return;
      }

      let result: MakeCallResult;
      if (sip) {
        result = await sip.makeCall(args.destination, {
          callId,
          ...(args.callerId ? { callerId: args.callerId } : {}),
        });
      } else {
        const placed = await provider.placeCall({
          idempotencyKey: requestId,
          callId,
          leadId: args.leadId,
          campaignId: args.campaignId,
          agentId: args.agentId,
          toNumber: args.destination,
          fromNumber: args.callerId ?? "",
        });
        result = {
          callId: placed.providerCallId,
          status:
            placed.status === "answered"
              ? "answered"
              : placed.status === "failed"
                ? "failed"
                : "ringing",
          detail: placed.status,
        };
      }

      const tracked = { provider, ...(sip ? { sip } : {}) };
      this.live.set(result.callId, tracked);
      this.live.set(callId, tracked);

      const failed = result.status === "failed";
      const diagnostic = failed
        ? classifyTelephonyFailure(result.detail ?? "call failed")
        : undefined;
      if (diagnostic) {
        diagnostic.requestId = requestId;
        if (integrationId) diagnostic.integrationId = integrationId;
        diagnostic.provider = providerName;
      }

      await prisma.call.update({
        where: { id: callId },
        data: {
          providerCallId: result.callId,
          status: failed ? "failed" : result.status === "answered" ? "answered" : "ringing",
          ...(diagnostic ? { endedAt: new Date(), diagnosticJson: diagnostic } : {}),
          ...(result.status === "answered" ? { answeredAt: new Date() } : {}),
        },
      });
      await prisma.callEvent.create({
        data: {
          callId,
          phase: result.status,
          detail: result.detail ?? null,
        },
      });
      if (failed) {
        await this.settleCallCharge(callId).catch(() => undefined);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await this.failOutbound(callId, requestId, integrationId, providerName, msg);
    }
  }

  private async failOutbound(
    callId: string,
    requestId: string,
    integrationId: string | null,
    providerName: string,
    raw: string,
  ): Promise<void> {
    const diagnostic = classifyTelephonyFailure(raw);
    diagnostic.requestId = requestId;
    if (integrationId) diagnostic.integrationId = integrationId;
    diagnostic.provider = providerName;
    const call = await prisma.call.findUnique({ where: { id: callId } });
    await prisma.call.update({
      where: { id: callId },
      data: { status: "failed", endedAt: new Date(), diagnosticJson: diagnostic },
    });
    await prisma.callEvent.create({
      data: { callId, phase: "failed", detail: diagnostic.message },
    });
    if (call?.organizationId && this.wallets) {
      await this.settleCallCharge(callId).catch(() => undefined);
    }
  }

  /** @deprecated prefer placeOutbound with integrationId */
  async testCall(destination: string): Promise<MakeCallResult> {
    const out = await this.placeOutbound({ destination, callerId: null });
    return {
      callId: out.providerCallId,
      status: out.status as MakeCallResult["status"],
      ...(out.detail ? { detail: out.detail } : {}),
    };
  }

  async getTestCallStatus(callId: string): Promise<SipCallPhase | string> {
    const detailed = await this.getTestCallStatusDetailed(callId);
    return detailed.status as SipCallPhase | string;
  }

  /** Status poll with diagnostic so LIVE UI can show operatorAction after SIP 503. */
  async getTestCallStatusDetailed(callId: string): Promise<{
    callId: string;
    status: string;
    provider: string;
    detail?: string;
    diagnostic?: TelephonyDiagnostic;
    requestId?: string | null;
  }> {
    const row = await prisma.call.findFirst({
      where: { OR: [{ id: callId }, { providerCallId: callId }] },
    });
    const providerCallId = row?.providerCallId?.trim() || null;
    const tracked =
      this.live.get(callId) ??
      (providerCallId ? this.live.get(providerCallId) : undefined);

    let status: string | null = null;

    // SIP stack keys calls by provider UUID, not the DB cuid returned to the UI.
    // After the DB/SIP id unify, callId itself is the SIP key once INVITE starts.
    if (tracked?.sip) {
      const sipKey = providerCallId ?? callId;
      try {
        const phase = await tracked.sip.getSipCallStatus(sipKey);
        const mapped =
          phase === "initiating"
            ? "initiated"
            : phase === "ended"
              ? "completed"
              : phase;
        if (row && row.status !== mapped && row.status !== "failed" && row.status !== "completed") {
          await prisma.call
            .update({
              where: { id: row.id },
              data: {
                status: mapped,
                ...(phase === "answered" ? { answeredAt: new Date() } : {}),
                ...(phase === "ended" || phase === "failed"
                  ? { endedAt: new Date() }
                  : {}),
                ...(!providerCallId ? { providerCallId: sipKey } : {}),
              },
            })
            .catch(() => undefined);
          await prisma.callEvent
            .create({
              data: {
                callId: row.id,
                phase,
                detail: `poll sync ${phase}`,
              },
            })
            .catch(() => undefined);
          if (phase === "ended" || phase === "failed") {
            await this.settleCallCharge(row.id).catch(() => undefined);
          }
        }
        status = phase;
      } catch {
        /* fall through to DB */
      }
    }

    if (status == null && tracked && !tracked.sip && providerCallId) {
      try {
        status = await tracked.provider.getCallStatus(providerCallId);
      } catch {
        /* fall through */
      }
    }

    if (status == null && this.defaultSip && providerCallId) {
      try {
        status = await this.defaultSip.getSipCallStatus(providerCallId);
      } catch {
        /* fall through */
      }
    }

    if (status == null) {
      if (!row?.status) status = "unknown";
      else status = row.status === "initiated" ? "initiating" : row.status;
    }

    const refreshed = row
      ? await prisma.call.findUnique({ where: { id: row.id } })
      : null;
    const diagnostic =
      refreshed?.diagnosticJson && typeof refreshed.diagnosticJson === "object"
        ? (refreshed.diagnosticJson as TelephonyDiagnostic)
        : undefined;

    return {
      callId: refreshed?.id ?? callId,
      status,
      provider: refreshed?.provider ?? this.provider.name,
      requestId: refreshed?.requestId ?? null,
      ...(diagnostic
        ? { detail: diagnostic.message, diagnostic }
        : refreshed?.status === "failed"
          ? { detail: "Call failed (no diagnostic stored)." }
          : {}),
    };
  }

  async hangupTestCall(callId: string): Promise<void> {
    const row = await prisma.call.findFirst({
      where: { OR: [{ id: callId }, { providerCallId: callId }] },
    });
    const key = row?.providerCallId ?? callId;
    const tracked = this.live.get(key);
    if (tracked?.sip) await tracked.sip.hangup(key);
    else if (tracked) await tracked.provider.hangupCall(key);
    else if (this.defaultSip) await this.defaultSip.hangup(key).catch(() => undefined);
    else await this.provider.hangupCall(key).catch(() => undefined);

    const endedAt = new Date();
    const durationSec = row?.startedAt
      ? Math.max(0, Math.round((endedAt.getTime() - row.startedAt.getTime()) / 1000))
      : 0;

    await prisma.call.updateMany({
      where: { OR: [{ id: callId }, { providerCallId: callId }, { providerCallId: key }] },
      data: {
        status: "completed",
        endedAt,
        durationSec,
        billableDurationSec: durationSec,
      },
    });
    if (row) {
      await prisma.callEvent.create({
        data: { callId: row.id, phase: "hangup", detail: "Call ended by user" },
      });
      await this.settleCallCharge(row.id);
    }
    this.live.delete(key);
    this.live.delete(callId);
  }

  /** Public terminal: settle or release wallet reservation (idempotent). */
  async finalizeCallBilling(callId: string): Promise<void> {
    await this.settleCallCharge(callId);
  }

  private async settleCallCharge(callId: string): Promise<void> {
    if (!this.wallets || !this.entitlements) return;
    const call = await prisma.call.findUnique({ where: { id: callId } });
    if (!call?.organizationId) return;
    if (call.chargeStatus === "charged" || call.chargeStatus === "released") return;

    const answered =
      call.status === "completed" ||
      call.status === "answered" ||
      Boolean(call.answeredAt);
    const duration = call.durationSec || call.billableDurationSec || 0;

    if (!answered || duration <= 0) {
      await this.wallets.releaseReservation({
        organizationId: call.organizationId,
        callId: call.id,
        reservationTxnId: call.reservationTxnId,
      });
      await prisma.call.update({
        where: { id: call.id },
        data: { chargeStatus: "released" },
      });
      await this.webhooks
        ?.dispatch({
          organizationId: call.organizationId,
          event: "call.ended",
          payload: {
            callId: call.id,
            status: call.status,
            durationSec: 0,
            customerChargeCents: 0,
            toNumber: call.toNumber,
            fromNumber: call.fromNumber,
          },
          idempotencyKey: `call.ended:${call.id}`,
        })
        .catch(() => undefined);
      return;
    }

    const rate = call.rateId
      ? await prisma.destinationRate.findUnique({ where: { id: call.rateId } })
      : null;
    const rateQuote = rate
      ? {
          rateId: rate.id,
          prefix: rate.prefix,
          sellMilliCentsPerMinute: rate.sellMilliCentsPerMinute,
          buyMilliCentsPerMinute: rate.buyMilliCentsPerMinute,
          connectionFeeMilliCents: rate.connectionFeeMilliCents,
          billingIncrementSec: rate.billingIncrementSec,
          minChargeMilliCents: rate.minChargeMilliCents,
        }
      : await this.entitlements.resolveRate(call.toNumber ?? "");

    const quote = quoteCallCharge({ durationSec: duration, rate: rateQuote });
    const billableMinutes = Math.ceil(quote.billableSeconds / 60);

    const packageResult = await this.entitlements.consumePackageMinutes({
      organizationId: call.organizationId,
      destination: call.toNumber ?? "",
      billableMinutes,
      callId: call.id,
    });

    // Charge wallet only for minutes not covered by package buckets.
    const chargeRatio =
      billableMinutes > 0 ? packageResult.walletMinutes / billableMinutes : 1;
    const walletChargeCents = Math.ceil(quote.chargeCents * chargeRatio);

    let txnId: string | null = null;
    if (walletChargeCents > 0) {
      const txn = await this.wallets.finalizeCallCharge({
        organizationId: call.organizationId,
        callId: call.id,
        chargeCents: walletChargeCents,
        reservationTxnId: call.reservationTxnId,
        ...(call.agentId ? { actorId: call.agentId } : {}),
      });
      txnId = txn.id;
    } else {
      await this.wallets.releaseReservation({
        organizationId: call.organizationId,
        callId: call.id,
        reservationTxnId: call.reservationTxnId,
      });
    }

    await prisma.call.update({
      where: { id: call.id },
      data: {
        customerChargeCents: walletChargeCents,
        providerCostCents: quote.providerCostCents,
        billableDurationSec: quote.billableSeconds,
        chargeStatus: "charged",
        ...(txnId ? { walletTxnId: txnId } : {}),
        rateId: rateQuote.rateId,
      },
    });

    await prisma.usageLedgerEntry
      .create({
        data: {
          organizationId: call.organizationId,
          kind: "CALL_CHARGE",
          minutesDelta: billableMinutes,
          amountCents: walletChargeCents,
          reference: call.id,
          idempotencyKey: `usage:call:${call.id}`,
        },
      })
      .catch(() => undefined);

    await prisma.subscription
      .updateMany({
        where: { organizationId: call.organizationId },
        data: { minutesUsed: { increment: billableMinutes } },
      })
      .catch(() => undefined);

    await this.webhooks
      ?.dispatch({
        organizationId: call.organizationId,
        event: "call.ended",
        payload: {
          callId: call.id,
          status: call.status,
          durationSec: duration,
          customerChargeCents: walletChargeCents,
          toNumber: call.toNumber,
          fromNumber: call.fromNumber,
        },
        idempotencyKey: `call.ended:${call.id}`,
      })
      .catch(() => undefined);
  }

  /**
   * Prefer durable IntegrationConfig (UI-saved) over boot-time SIP_* env.
   * Env remains a bootstrap fallback when nothing is saved yet.
   */
  private resolveStoredSip(integrationId?: string | null): {
    provider: TelephonyProvider;
    sip?: SipTrunkProvider;
    name: string;
    integrationId: string;
  } | null {
    if (!this.integrations) return null;
    const store = this.integrations.getStore();
    const candidates = integrationId
      ? [integrationId]
      : ["sip.commpeak", "sip.carrier", "sip.asterisk"];
    for (const id of candidates) {
      try {
        const pub = store.getPublic(id);
        if (!pub.enabled && !integrationId) continue;
        const password =
          store.revealSecret(id, "password") ??
          store.revealSecret(id, "apiKey") ??
          store.revealSecret(id, "authToken") ??
          "";
        const username = String(pub.settings.username ?? "").trim();
        if (!password || !username) continue;
        const resolved = this.resolveFromIntegration({
          id,
          definitionId: pub.definitionId,
          settings: pub.settings,
          secrets: { password },
        });
        return { ...resolved, integrationId: id };
      } catch {
        /* try next */
      }
    }
    return null;
  }

  async testConnection(integrationId?: string): Promise<{
    ok: boolean;
    health: string;
    detail: string;
    provider: string;
    didhubApi?: { status: string; details: string; code?: string };
  }> {
    const didhubClient = DidHubApiClient.fromEnv(process.env);
    const didhubApi = didhubClient ? await didhubClient.healthCheck() : undefined;

    try {
      const stored = this.resolveStoredSip(integrationId);
      if (stored) {
        await stored.provider.connect({ strict: true });
        const health = await stored.provider.healthCheck();
        return {
          ok: health.status === "healthy" || health.status === "degraded",
          health: health.status,
          detail: health.details ?? "Connection check completed",
          provider: stored.name,
          ...(didhubApi
            ? {
                didhubApi: {
                  status: didhubApi.status,
                  details: didhubApi.details,
                  ...(didhubApi.code ? { code: didhubApi.code } : {}),
                },
              }
            : {}),
        };
      }
      if (integrationId) {
        return {
          ok: false,
          health: "unhealthy",
          detail:
            "No SIP username/password saved for this trunk. Open SIP & test calls, enter credentials, and Save — they persist in the database.",
          provider: this.provider.name,
          ...(didhubApi
            ? {
                didhubApi: {
                  status: didhubApi.status,
                  details: didhubApi.details,
                  ...(didhubApi.code ? { code: didhubApi.code } : {}),
                },
              }
            : {}),
        };
      }
      const health = await this.provider.healthCheck();
      const detailParts = [health.details ?? "Default provider health (env SIP_*)"];
      if (didhubApi) detailParts.push(`DidHub API: ${didhubApi.details}`);
      return {
        ok: health.status !== "unhealthy",
        health: health.status,
        detail: detailParts.join(" | "),
        provider: this.provider.name,
        ...(didhubApi
          ? {
              didhubApi: {
                status: didhubApi.status,
                details: didhubApi.details,
                ...(didhubApi.code ? { code: didhubApi.code } : {}),
              },
            }
          : {}),
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const diagnostic = classifyTelephonyFailure(msg);
      return {
        ok: false,
        health: "unhealthy",
        detail: diagnostic.message,
        provider: this.provider.name,
        ...(didhubApi
          ? {
              didhubApi: {
                status: didhubApi.status,
                details: didhubApi.details,
                ...(didhubApi.code ? { code: didhubApi.code } : {}),
              },
            }
          : {}),
      };
    }
  }
}
