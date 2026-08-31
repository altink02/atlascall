import { Controller, Get, Post, Body, Param, UseGuards, Inject } from '@nestjs/common';
import { SupportService } from './support.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { z } from 'zod';

const CreateTicketSchema = z.object({
  subject: z.string().min(3).max(120),
  organizationName: z.string().min(2).max(120),
  contactEmail: z.string().email(),
  contactName: z.string().min(2).max(80),
  message: z.string().min(5).max(4000),
});

const ReplySchema = z.object({
  body: z.string().min(1).max(4000),
});

const SUPPORT_READ = ['agent.desktop', 'tenant.users.manage', 'tenant.settings.manage', 'platform.tenants.manage'] as const;

@Controller('support')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SupportController {
  constructor(@Inject(SupportService) private readonly support: SupportService) {}

  @Get('tickets')
  @RequirePermissions(...SUPPORT_READ)
  async list(@CurrentUser() user: any) {
    const data =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? await this.support.listForAdmin()
        : await this.support.listForClient(user.email, user.orgId);
    return { success: true, data, error: null };
  }

  @Get('unread')
  @RequirePermissions('platform.tenants.manage')
  async unread(@CurrentUser() user: any) {
    if (user.role !== 'PLATFORM_SUPER_ADMIN') {
      return { success: true, data: { count: 0 }, error: null };
    }
    return { success: true, data: { count: await this.support.adminUnreadCount() }, error: null };
  }

  @Get('tickets/:id')
  @RequirePermissions(...SUPPORT_READ)
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.support.get(id, user.role, user.email),
      error: null,
    };
  }

  @Post('tickets')
  @RequirePermissions(...SUPPORT_READ)
  async create(@Body() body: unknown, @CurrentUser() user: any) {
    const dto = CreateTicketSchema.parse(body);
    return {
      success: true,
      data: await this.support.create({
        ...dto,
        organizationId: user.orgId ?? null,
        contactUserId: user.sub ?? null,
      }),
      error: null,
    };
  }

  @Post('tickets/:id/reply')
  @RequirePermissions(...SUPPORT_READ)
  async reply(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    const dto = ReplySchema.parse(body);
    const senderRole = user.role === 'PLATFORM_SUPER_ADMIN' ? ('admin' as const) : ('client' as const);
    const senderName = user.role === 'PLATFORM_SUPER_ADMIN' ? 'Platform Support' : (user.name ?? user.email ?? 'Client');
    return {
      success: true,
      data: await this.support.reply(id, senderRole, senderName, dto.body, user.role, user.email),
      error: null,
    };
  }

  @Post('tickets/:id/read')
  @RequirePermissions(...SUPPORT_READ)
  async markRead(@Param('id') id: string, @CurrentUser() user: any) {
    const reader = user.role === 'PLATFORM_SUPER_ADMIN' ? ('admin' as const) : ('client' as const);
    return {
      success: true,
      data: await this.support.markRead(id, reader, user.role, user.email),
      error: null,
    };
  }
}
