import { Controller, Get, Post, Patch, Body, Param, UseGuards, Inject } from '@nestjs/common';
import { DialerService } from './dialer.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('dialer')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DialerController {
  constructor(@Inject(DialerService) private readonly dialer: DialerService) {}

  @Get('presence')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async getPresence(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.dialer.getPresence(user.sub),
      error: null,
    };
  }

  @Patch('presence')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async presence(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.setPresence(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('next')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async next(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.getNextLead(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('dial')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async dial(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.dialNext(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('manual-dial')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async manualDial(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.manualDial(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('wrap-up')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async wrapUp(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.completeWrapUp(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('skip')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async skip(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.skipLead(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('lease/renew')
  @RequirePermissions('agent.autodial', 'agent.desktop')
  async renewLease(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.dialer.renewLease(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('campaigns/:id/expire-leases')
  @RequirePermissions('tenant.campaigns.manage', 'agent.autodial')
  async expireLeases(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.dialer.expireStaleLeases(id, user.orgId, user.role),
      error: null,
    };
  }

  @Patch('campaigns/:id/pause')
  @RequirePermissions('tenant.campaigns.manage', 'agent.autodial')
  async pause(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.dialer.pauseQueue(id, user.orgId, user.role),
      error: null,
    };
  }

  @Patch('campaigns/:id/resume')
  @RequirePermissions('tenant.campaigns.manage', 'agent.autodial')
  async resume(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.dialer.resumeQueue(id, user.orgId, user.role),
      error: null,
    };
  }
}
