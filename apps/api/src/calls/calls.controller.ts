import { Controller, Post, Body, UseGuards, Inject } from '@nestjs/common';
import { CallsService } from './calls.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { DialSchema, HangupSchema } from './dto/calls.dto.js';

@Controller('calls')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CallsController {
  constructor(@Inject(CallsService) private readonly calls: CallsService) {}

  @Post('dial')
  @RequirePermissions('agent.autodial')
  async dial(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = DialSchema.parse(body);
    return {
      success: true,
      data: await this.calls.dial(user.sub, user.orgId ?? null, user.role, dto),
      error: null,
    };
  }

  @Post('hangup')
  @RequirePermissions('agent.autodial')
  async hangup(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = HangupSchema.parse(body);
    return {
      success: true,
      data: await this.calls.hangup(user.sub, user.orgId ?? null, user.role, dto.callId),
      error: null,
    };
  }
}
