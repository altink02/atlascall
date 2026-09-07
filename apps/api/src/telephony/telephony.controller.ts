import { z } from "zod";
import { validateE164 } from "@atlascall/telephony";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { TelephonyService } from "./telephony.service.js";
import { PreDialGateService } from "../compliance/pre-dial-gate.service.js";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";

const TestCallSchema = z.object({
  destination: z.string().min(8).max(20),
  integrationId: z.string().min(1).optional(),
  callerId: z.string().min(3).max(20).optional(),
  idempotencyKey: z.string().min(8).max(80).optional(),
  leadId: z.string().min(1).optional(),
  campaignId: z.string().min(1).optional(),
});

@Controller("telephony")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TelephonyController {
  constructor(
    @Inject(TelephonyService) private readonly telephony: TelephonyService,
    @Inject(PreDialGateService) private readonly preDial: PreDialGateService,
  ) {}

  @Get("providers")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  listProviders() {
    return {
      success: true,
      data: {
        items: [
          { type: "didhub", label: "DidHub SIP", catalogId: "sip.didhub" },
          { type: "commpeak", label: "CommPeak SIP", catalogId: "sip.commpeak" },
          { type: "twilio", label: "Twilio (trial OK)", catalogId: "numbers.twilio" },
          { type: "generic_sip", label: "Generic SIP", catalogId: "sip.carrier" },
          { type: "mock", label: "Mock", catalogId: "numbers.mock" },
        ],
        defaultMode: this.telephony.mode,
      },
    };
  }

  private async assertFreeTestGate(args: {
    orgId?: string | null;
    userId: string;
    userRole: string;
    destination: string;
    leadId?: string;
    campaignId?: string;
  }) {
    const health = await this.telephony.provider.healthCheck();
    const telephonyHealthy = health.status === "healthy" || health.status === "degraded";
    const gate = await this.preDial.evaluate({
      path: "free_test",
      organizationId: args.orgId ?? null,
      userRole: args.userRole,
      destination: args.destination,
      telephonyHealthy,
      agentId: args.userId,
      ...(args.leadId ? { leadId: args.leadId } : {}),
      ...(args.campaignId ? { campaignId: args.campaignId } : {}),
    });
    if (!gate.ok) {
      throw new BadRequestException({
        code: gate.code,
        codes: gate.codes,
        message: gate.message,
        reasons: gate.reasons,
      });
    }
    return gate;
  }

  @Post("test-call")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  async testCall(
    @CurrentUser() user: { sub: string; orgId?: string | null; role: string },
    @Body() body: unknown,
    @Headers("idempotency-key") idemHeader?: string,
  ) {
    const parsed = TestCallSchema.parse(body);
    const destination = validateE164(parsed.destination);
    await this.assertFreeTestGate({
      orgId: user.orgId ?? null,
      userId: user.sub,
      userRole: user.role,
      destination,
      ...(parsed.leadId ? { leadId: parsed.leadId } : {}),
      ...(parsed.campaignId ? { campaignId: parsed.campaignId } : {}),
    });
    const idempotencyKey = parsed.idempotencyKey ?? idemHeader?.trim() ?? undefined;
    const result = await this.telephony.placeOutbound({
      destination,
      organizationId: user.orgId ?? null,
      agentId: user.sub,
      ...(parsed.integrationId ? { integrationId: parsed.integrationId } : {}),
      ...(parsed.callerId ? { callerId: parsed.callerId } : {}),
      ...(parsed.leadId ? { leadId: parsed.leadId } : {}),
      ...(parsed.campaignId ? { campaignId: parsed.campaignId } : {}),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    return {
      success: true,
      data: {
        initiated: result.status !== "failed",
        callId: result.callId,
        providerCallId: result.providerCallId,
        status: result.status,
        detail: result.detail ?? null,
        provider: result.provider,
        integrationId: result.integrationId,
        requestId: result.requestId,
        diagnostic: result.diagnostic ?? null,
      },
    };
  }

  @Post("integrations/:id/test-connection")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage")
  async testConnection(@Param("id") id: string) {
    const result = await this.telephony.testConnection(id);
    return { success: true, data: result };
  }

  @Post("integrations/:id/test-call")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  async testCallForIntegration(
    @CurrentUser() user: { sub: string; orgId?: string | null; role: string },
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const parsed = TestCallSchema.omit({ integrationId: true }).parse(body);
    const destination = validateE164(parsed.destination);
    await this.assertFreeTestGate({
      orgId: user.orgId ?? null,
      userId: user.sub,
      userRole: user.role,
      destination,
      ...(parsed.leadId ? { leadId: parsed.leadId } : {}),
      ...(parsed.campaignId ? { campaignId: parsed.campaignId } : {}),
    });
    const result = await this.telephony.placeOutbound({
      destination,
      integrationId: id,
      organizationId: user.orgId ?? null,
      agentId: user.sub,
      ...(parsed.callerId ? { callerId: parsed.callerId } : {}),
      ...(parsed.leadId ? { leadId: parsed.leadId } : {}),
      ...(parsed.campaignId ? { campaignId: parsed.campaignId } : {}),
      ...(parsed.idempotencyKey ? { idempotencyKey: parsed.idempotencyKey } : {}),
    });
    return {
      success: true,
      data: {
        initiated: result.status !== "failed",
        callId: result.callId,
        providerCallId: result.providerCallId,
        status: result.status,
        detail: result.detail ?? null,
        provider: result.provider,
        integrationId: result.integrationId,
        requestId: result.requestId,
        diagnostic: result.diagnostic ?? null,
      },
    };
  }

  @Get("test-call/:callId")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial", "ops.calls.view")
  async testCallStatus(@Param("callId") callId: string) {
    const result = await this.telephony.getTestCallStatusDetailed(callId);
    return {
      success: true,
      data: {
        callId: result.callId,
        status: result.status,
        provider: result.provider,
        detail: result.detail ?? null,
        diagnostic: result.diagnostic ?? null,
        requestId: result.requestId ?? null,
      },
    };
  }

  @Post("test-call/:callId/hangup")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  async hangupTestCall(@Param("callId") callId: string) {
    await this.telephony.hangupTestCall(callId);
    return { success: true, data: { callId, status: "ended" } };
  }

  @Get("health")
  @RequirePermissions(
    "tenant.telephony.manage",
    "platform.integrations.manage",
    "ops.live.view",
    "agent.desktop",
    "agent.dial",
  )
  async health(@Query("integrationId") integrationId?: string) {
    const result = await this.telephony.testConnection(integrationId);
    return { success: true, data: result };
  }

  /**
   * Media bridge join — NOT IMPLEMENTED until FEATURE_WEBRTC + gateway.
   * Returns structured NOT_SUPPORTED so LIVE UI never pretends agents can talk.
   * See docs/MEDIA_BRIDGE_ARCHITECTURE.md.
   */
  @Post("calls/:callId/media-session")
  @RequirePermissions("agent.desktop", "agent.dial", "agent.autodial")
  mediaSession(@Param("callId") callId: string) {
    const webrtcFlag = process.env.FEATURE_WEBRTC === "true";
    return {
      success: false,
      data: null,
      error: {
        code: webrtcFlag ? "MEDIA_UNAVAILABLE" : "NOT_SUPPORTED",
        message: webrtcFlag
          ? "FEATURE_WEBRTC is on but no media gateway is configured. See MEDIA_BRIDGE_ARCHITECTURE.md."
          : "Media bridge is not implemented. Agent mic cannot join the SIP call yet. See MEDIA_BRIDGE_ARCHITECTURE.md.",
        callId,
        status: "MEDIA_UNAVAILABLE",
        featureWebRtc: webrtcFlag,
      },
    };
  }
}
