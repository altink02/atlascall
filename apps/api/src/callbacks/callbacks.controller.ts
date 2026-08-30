import { Controller, Get, Post, Put, Patch, Delete, Body, Param, Query, UseGuards, Inject } from '@nestjs/common';
import { CallbacksService } from './callbacks.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('callbacks')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CallbacksController {
  constructor(@Inject(CallbacksService) private readonly callbacks: CallbacksService) {}

  @Get()
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage', 'ops.live.view')
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return {
      success: true,
      data: await this.callbacks.list(user.sub, user.orgId, user.role, query),
      error: null,
    };
  }

  @Get(':id')
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.callbacks.get(id, user.sub, user.orgId, user.role),
      error: null,
    };
  }

  @Post()
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage')
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.callbacks.create(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Put(':id')
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage')
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.callbacks.update(id, user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Patch(':id/complete')
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage')
  async complete(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { callId?: string }) {
    return {
      success: true,
      data: await this.callbacks.complete(id, user.sub, user.orgId, user.role, body.callId),
      error: null,
    };
  }

  @Patch(':id/cancel')
  @RequirePermissions('agent.callbacks.own', 'tenant.leads.manage')
  async cancel(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.callbacks.cancel(id, user.sub, user.orgId, user.role),
      error: null,
    };
  }
}
