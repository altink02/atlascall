import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  CommPeakProvider,
  MockTelephonyProvider,
  classifyTelephonyFailure,
  createTelephonyProvider,
  loadSipProviderConfig,
  type MakeCallResult,
  type SipCallPhase,
  type SipTrunkProvider,
  type TelephonyDiagnostic,
  type TelephonyProvider,
} from "@atlascall/telephony";
import { IntegrationsService } from "../integrations/integrations.service.js";

const prisma = new PrismaClient();

export type OutboundCallInput = {
  destination: string;
  idempotencyKey?: string;
  integrationId?: string;
  organizationId?: string | null;
  agentId?: string | null;
  callerId?: string | null;
  leadId?: string | null;
  campaignId?: string | null;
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

  constructor(@Optional() @Inject(IntegrationsService) private readonly integrations?: IntegrationsService) {
    const kind = (process.env.SIP_PROVIDER ?? process.env.TELEPHONY_PROVIDER ?? "mock")
      .trim()
      .toLowerCase();

    try {
      if (kind === "commpeak" || kind === "generic_sip") {
        const cfg = loadSipProviderConfig(process.env);
        if (!cfg) throw new Error("SIP config incomplete");
        const trunk = new CommPeakProvider(cfg);
        this.provider = trunk;
        this.defaultSip = trunk;
        this.mode = kind === "generic_sip" ? "generic_sip" : "commpeak";
        console.log(`Telephony: default SIP provider=${this.mode} (${cfg.domain})`);
      } else if (kind === "twilio") {
        this.provider = createTelephonyProvider({
          type: "twilio",
          twilio: {
            accountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
            authToken: process.env.TWILIO_AUTH_TOKEN ?? "",
            fromNumber: process.env.TWILIO_FROM_NUMBER ?? "+10000000000",
          },
        });
        this.defaultSip = null;
        this.mode = "twilio";
      } else {
        this.provider = new MockTelephonyProvider();
        this.defaultSip = null;
        this.mode = "mock";
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`Telephony boot fallback to mock (${msg})`);
      this.provider = new MockTelephonyProvider();
      this.defaultSip = null;
      this.mode = "mock";
    }
  }

  isLive(): boolean {
    return this.mode !== "mock" && this.provider.name !== "mock";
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
        transport: String(row.settings.transport ?? "udp") as "udp" | "tcp" | "tls" | "wss",
        channelLimit: Number(row.settings.channelLimit ?? process.env.SIP_CHANNEL_LIMIT ?? 1),
        callerId: String(row.settings.callerId ?? row.settings.username ?? ""),
        wsUrl: String(row.settings.wsUrl ?? ""),
      };
      const trunk = new CommPeakProvider(sip);
      return { provider: trunk, sip: trunk, name: type };
    }

    return { provider: new MockTelephonyProvider(), name: "mock" };
  }

  async placeOutbound(input: OutboundCallInput): Promise<OutboundCallResult> {
    const requestId = input.idempotencyKey ?? randomUUID();
    let provider = this.provider;
    let sip = this.defaultSip;
    let providerName = this.provider.name;
    let integrationId = input.integrationId ?? null;

    if (input.organizationId && input.callerId) {
      const authorizedCallerId = await prisma.callerId.findFirst({
        where: {
          organizationId: input.organizationId,
          e164: input.callerId,
          enabled: true,
        },
      });
      if (!authorizedCallerId) {
        const diagnostic = classifyTelephonyFailure(
          `Caller ID ${input.callerId} is not enabled for this organization`,
        );
        diagnostic.requestId = requestId;
        if (integrationId) diagnostic.integrationId = integrationId;
        diagnostic.provider = providerName;
        const call = await prisma.call.create({
          data: {
            organizationId: input.organizationId,
            toNumber: input.destination,
            fromNumber: input.callerId,
            status: "failed",
            provider: providerName,
            requestId,
            diagnosticJson: diagnostic,
            endedAt: new Date(),
            ...(input.agentId ? { agentId: input.agentId } : {}),
            ...(input.leadId ? { leadId: input.leadId } : {}),
            ...(input.campaignId ? { campaignId: input.campaignId } : {}),
            ...(integrationId ? { integrationId } : {}),
          },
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

    if (input.integrationId && this.integrations) {
      const store = this.integrations.getStore();
      const pub = store.getPublic(input.integrationId);
      const password = store.revealSecret(input.integrationId, "password")
        ?? store.revealSecret(input.integrationId, "apiKey")
        ?? store.revealSecret(input.integrationId, "authToken")
        ?? "";
      const resolved = this.resolveFromIntegration({
        id: input.integrationId,
        definitionId: pub.definitionId,
        settings: pub.settings,
        secrets: { password },
      });
      provider = resolved.provider;
      sip = resolved.sip ?? null;
      providerName = resolved.name;
      try {
        await provider.connect();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const diagnostic = classifyTelephonyFailure(msg);
        diagnostic.requestId = requestId;
        diagnostic.integrationId = input.integrationId;
        diagnostic.provider = providerName;
        const call = await prisma.call.create({
          data: {
            toNumber: input.destination,
            status: "failed",
            provider: providerName,
            integrationId: input.integrationId,
            requestId,
            diagnosticJson: diagnostic,
            endedAt: new Date(),
            ...(input.organizationId ? { organizationId: input.organizationId } : {}),
            ...(input.agentId ? { agentId: input.agentId } : {}),
            ...(input.leadId ? { leadId: input.leadId } : {}),
            ...(input.campaignId ? { campaignId: input.campaignId } : {}),
            ...(input.callerId ? { fromNumber: input.callerId } : {}),
          },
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

    const callRow = await prisma.call.create({
      data: {
        toNumber: input.destination,
        status: "initiated",
        provider: providerName,
        requestId,
        ...(input.organizationId ? { organizationId: input.organizationId } : {}),
        ...(input.agentId ? { agentId: input.agentId } : {}),
        ...(input.leadId ? { leadId: input.leadId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.callerId ? { fromNumber: input.callerId } : {}),
        ...(integrationId ? { integrationId } : {}),
      },
    });
    await prisma.callEvent.create({
      data: { callId: callRow.id, phase: "initiating", detail: `requestId=${requestId}` },
    });

    try {
      let result: MakeCallResult;
      if (sip) {
        result = await sip.makeCall(input.destination);
      } else {
        const placed = await provider.placeCall({
          idempotencyKey: requestId,
          callId: callRow.id,
          leadId: input.leadId ?? "manual",
          campaignId: input.campaignId ?? "manual",
          agentId: input.agentId ?? "system",
          toNumber: input.destination,
          fromNumber: input.callerId ?? process.env.SIP_CALLER_ID ?? "+10000000000",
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

      this.live.set(result.callId, { provider, ...(sip ? { sip } : {}) });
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
        where: { id: callRow.id },
        data: {
          providerCallId: result.callId,
          status: failed ? "failed" : result.status === "answered" ? "answered" : "ringing",
          ...(diagnostic ? { endedAt: new Date(), diagnosticJson: diagnostic } : {}),
          ...(result.status === "answered" ? { answeredAt: new Date() } : {}),
        },
      });
      await prisma.callEvent.create({
        data: {
          callId: callRow.id,
          phase: result.status,
          detail: result.detail ?? null,
        },
      });

      return {
        callId: callRow.id,
        providerCallId: result.callId,
        status: result.status,
        provider: providerName,
        integrationId,
        requestId,
        ...(result.detail ? { detail: result.detail } : {}),
        ...(diagnostic ? { diagnostic } : {}),
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const diagnostic = classifyTelephonyFailure(msg);
      diagnostic.requestId = requestId;
      if (integrationId) diagnostic.integrationId = integrationId;
      diagnostic.provider = providerName;
      await prisma.call.update({
        where: { id: callRow.id },
        data: { status: "failed", endedAt: new Date(), diagnosticJson: diagnostic },
      });
      await prisma.callEvent.create({
        data: { callId: callRow.id, phase: "failed", detail: diagnostic.message },
      });
      return {
        callId: callRow.id,
        providerCallId: callRow.id,
        status: "failed",
        provider: providerName,
        integrationId,
        requestId,
        detail: diagnostic.message,
        diagnostic,
      };
    }
  }

  /** @deprecated prefer placeOutbound with integrationId */
  async testCall(destination: string): Promise<MakeCallResult> {
    const out = await this.placeOutbound({ destination });
    return {
      callId: out.providerCallId,
      status: out.status as MakeCallResult["status"],
      ...(out.detail ? { detail: out.detail } : {}),
    };
  }

  async getTestCallStatus(callId: string): Promise<SipCallPhase | string> {
    const tracked = this.live.get(callId);
    if (tracked?.sip) return tracked.sip.getSipCallStatus(callId);
    if (tracked) return tracked.provider.getCallStatus(callId);
    if (this.defaultSip) {
      try {
        return await this.defaultSip.getSipCallStatus(callId);
      } catch {
        /* fall through */
      }
    }
    const row = await prisma.call.findFirst({
      where: { OR: [{ id: callId }, { providerCallId: callId }] },
    });
    return row?.status ?? "unknown";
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

    await prisma.call.updateMany({
      where: { OR: [{ id: callId }, { providerCallId: callId }, { providerCallId: key }] },
      data: { status: "completed", endedAt: new Date() },
    });
    if (row) {
      await prisma.callEvent.create({
        data: { callId: row.id, phase: "hangup", detail: "Call ended by user" },
      });
    }
    this.live.delete(key);
    this.live.delete(callId);
  }

  async testConnection(integrationId?: string): Promise<{
    ok: boolean;
    health: string;
    detail: string;
    provider: string;
  }> {
    try {
      if (integrationId && this.integrations) {
        const store = this.integrations.getStore();
        const pub = store.getPublic(integrationId);
        const password = store.revealSecret(integrationId, "password") ?? "";
        const resolved = this.resolveFromIntegration({
          id: integrationId,
          definitionId: pub.definitionId,
          settings: pub.settings,
          secrets: { password },
        });
        await resolved.provider.connect();
        const health = await resolved.provider.healthCheck();
        return {
          ok: health.status === "healthy" || health.status === "degraded",
          health: health.status,
          detail: health.details ?? "Connection check completed",
          provider: resolved.name,
        };
      }
      const health = await this.provider.healthCheck();
      return {
        ok: health.status !== "unhealthy",
        health: health.status,
        detail: health.details ?? "Default provider health",
        provider: this.provider.name,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const diagnostic = classifyTelephonyFailure(msg);
      return {
        ok: false,
        health: "unhealthy",
        detail: diagnostic.message,
        provider: this.provider.name,
      };
    }
  }
}
