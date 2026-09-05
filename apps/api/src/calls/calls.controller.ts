import { Controller, Get, Post, Body, Param, Query, UseGuards, Inject } from '@nestjs/common';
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

  @Get()
  @RequirePermissions('ops.calls.view', 'agent.dial')
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return {
      success: true,
      data: await this.calls.list(user.sub, user.orgId ?? null, user.role, query),
      error: null,
    };
  }

  @Get(':id')
  @RequirePermissions('ops.calls.view', 'agent.dial')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.calls.get(id, user.sub, user.orgId ?? null, user.role),
      error: null,
    };
  }

  @Post('dial')
  @RequirePermissions('agent.autodial', 'agent.dial')
  async dial(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = DialSchema.parse(body);
    return {
      success: true,
      data: await this.calls.dial(user.sub, user.orgId ?? null, user.role, dto),
      error: null,
    };
  }

  @Post('hangup')
  @RequirePermissions('agent.autodial', 'agent.dial')
  async hangup(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = HangupSchema.parse(body);
    return {
      success: true,
      data: await this.calls.hangup(user.sub, user.orgId ?? null, user.role, dto.callId),
      error: null,
    };
  }
}
