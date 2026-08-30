import { Controller, Get, Patch, Param, UseGuards, Inject } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  async list(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.list(user.sub),
      error: null,
    };
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.unreadCount(user.sub),
      error: null,
    };
  }

  @Patch('read-all')
  async markAllRead(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.markAllRead(user.sub),
      error: null,
    };
  }

  @Patch(':id/read')
  async markRead(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notifications.markRead(id, user.sub),
      error: null,
    };
  }
}
