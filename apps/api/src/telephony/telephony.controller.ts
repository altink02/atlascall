import { z } from "zod";
import { validateE164 } from "@atlascall/telephony";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { TelephonyService } from "./telephony.service.js";
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";

const TestCallSchema = z.object({
  destination: z.string().min(8).max(20),
});

@Controller("telephony")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TelephonyController {
  constructor(@Inject(TelephonyService) private readonly telephony: TelephonyService) {}

  @Post("test-call")
  @RequirePermissions("platform.integrations.manage")
  async testCall(@Body() body: unknown) {
    const parsed = TestCallSchema.parse(body);
    const destination = validateE164(parsed.destination);
    const result = await this.telephony.testCall(destination);
    return {
      success: true,
      data: {
        initiated: result.status !== "failed",
        callId: result.callId,
        status: result.status,
        detail: result.detail ?? null,
        provider: this.telephony.provider.name,
      },
    };
  }

  @Get("test-call/:callId")
  @RequirePermissions("platform.integrations.manage")
  async testCallStatus(@Param("callId") callId: string) {
    const status = await this.telephony.getTestCallStatus(callId);
    return { success: true, data: { callId, status, provider: this.telephony.provider.name } };
  }

  @Post("test-call/:callId/hangup")
  @RequirePermissions("platform.integrations.manage")
  async hangupTestCall(@Param("callId") callId: string) {
    await this.telephony.hangupTestCall(callId);
    return { success: true, data: { callId, status: "ended" } };
  }
}
