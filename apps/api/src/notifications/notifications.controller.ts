import { Body, Controller, Get, Patch, Param, Put, UseGuards, Inject } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

const NOTIFY_PERMS = [
  'agent.desktop',
  'tenant.users.manage',
  'ops.live.view',
  'platform.tenants.manage',
  'reports.tenant',
  'tenant.billing.view',
] as const;

@Controller('notifications')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  @RequirePermissions(...NOTIFY_PERMS)
  async list(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.list(user.sub),
      error: null,
    };
  }

  @Get('preferences')
  @RequirePermissions(...NOTIFY_PERMS)
  async getPreferences(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.getPreferences(user.sub),
      error: null,
    };
  }

  @Put('preferences')
  @RequirePermissions(...NOTIFY_PERMS)
  async setPreferences(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.notifications.setPreferences(user.sub, body as any),
      error: null,
    };
  }

  @Get('unread-count')
  @RequirePermissions(...NOTIFY_PERMS)
  async unreadCount(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.unreadCount(user.sub),
      error: null,
    };
  }

  @Patch('read-all')
  @RequirePermissions(...NOTIFY_PERMS)
  async markAllRead(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.markAllRead(user.sub),
      error: null,
    };
  }

  @Patch(':id/read')
  @RequirePermissions(...NOTIFY_PERMS)
  async markRead(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.markRead(id, user.sub),
      error: null,
    };
  }
}
