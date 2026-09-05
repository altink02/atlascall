import { z } from "zod";
import { validateE164 } from "@atlascall/telephony";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { TelephonyService } from "./telephony.service.js";
import {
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
});

@Controller("telephony")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TelephonyController {
  constructor(@Inject(TelephonyService) private readonly telephony: TelephonyService) {}

  @Get("providers")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  listProviders() {
    return {
      success: true,
      data: {
        items: [
          { type: "commpeak", label: "CommPeak SIP", catalogId: "sip.commpeak" },
          { type: "twilio", label: "Twilio", catalogId: "numbers.twilio" },
          { type: "generic_sip", label: "Generic SIP", catalogId: "sip.carrier" },
          { type: "mock", label: "Mock", catalogId: "numbers.mock" },
        ],
        defaultMode: this.telephony.mode,
      },
    };
  }

  @Post("test-call")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  async testCall(
    @CurrentUser() user: { sub: string; orgId?: string | null },
    @Body() body: unknown,
    @Headers("idempotency-key") idemHeader?: string,
  ) {
    const parsed = TestCallSchema.parse(body);
    const destination = validateE164(parsed.destination);
    const idempotencyKey = parsed.idempotencyKey ?? idemHeader?.trim() ?? undefined;
    const result = await this.telephony.placeOutbound({
      destination,
      organizationId: user.orgId ?? null,
      agentId: user.sub,
      ...(parsed.integrationId ? { integrationId: parsed.integrationId } : {}),
      ...(parsed.callerId ? { callerId: parsed.callerId } : {}),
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
    @CurrentUser() user: { sub: string; orgId?: string | null },
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const parsed = TestCallSchema.omit({ integrationId: true }).parse(body);
    const destination = validateE164(parsed.destination);
    const result = await this.telephony.placeOutbound({
      destination,
      integrationId: id,
      organizationId: user.orgId ?? null,
      agentId: user.sub,
      ...(parsed.callerId ? { callerId: parsed.callerId } : {}),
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
    const status = await this.telephony.getTestCallStatus(callId);
    return {
      success: true,
      data: { callId, status, provider: this.telephony.provider.name },
    };
  }

  @Post("test-call/:callId/hangup")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "agent.dial")
  async hangupTestCall(@Param("callId") callId: string) {
    await this.telephony.hangupTestCall(callId);
    return { success: true, data: { callId, status: "ended" } };
  }

  @Get("health")
  @RequirePermissions("tenant.telephony.manage", "platform.integrations.manage", "ops.live.view")
  async health(@Query("integrationId") integrationId?: string) {
    const result = await this.telephony.testConnection(integrationId);
    return { success: true, data: result };
  }
}
