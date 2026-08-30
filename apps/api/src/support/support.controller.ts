import { Controller, Get, Post, Body, Param, UseGuards, Inject } from '@nestjs/common';
import { SupportService } from './support.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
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

@Controller('support')
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(@Inject(SupportService) private readonly support: SupportService) {}

  @Get('tickets')
  list(@CurrentUser() user: any) {
    const data =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? this.support.listForAdmin()
        : this.support.listForClient(user.email);
    return { success: true, data, error: null };
  }

  @Get('unread')
  unread(@CurrentUser() user: any) {
    if (user.role !== 'PLATFORM_SUPER_ADMIN') {
      return { success: true, data: { count: 0 }, error: null };
    }
    return { success: true, data: { count: this.support.adminUnreadCount() }, error: null };
  }

  @Get('tickets/:id')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: this.support.get(id, user.role, user.email),
      error: null,
    };
  }

  @Post('tickets')
  create(@Body() body: unknown) {
    const dto = CreateTicketSchema.parse(body);
    return { success: true, data: this.support.create(dto), error: null };
  }

  @Post('tickets/:id/reply')
  reply(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    const dto = ReplySchema.parse(body);
    const senderRole = user.role === 'PLATFORM_SUPER_ADMIN' ? 'admin' as const : 'client' as const;
    const senderName = user.role === 'PLATFORM_SUPER_ADMIN' ? 'Platform Support' : (user.email ?? 'Client');
    return {
      success: true,
      data: this.support.reply(id, senderRole, senderName, dto.body, user.role, user.email),
      error: null,
    };
  }

  @Post('tickets/:id/read')
  markRead(@Param('id') id: string, @CurrentUser() user: any) {
    const reader = user.role === 'PLATFORM_SUPER_ADMIN' ? 'admin' as const : 'client' as const;
    return {
      success: true,
      data: this.support.markRead(id, reader, user.role, user.email),
      error: null,
    };
  }
}
