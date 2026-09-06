import { Controller, Get, Header, Query, Res, UseGuards, Inject } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AuditService } from './audit.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('audit')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AuditController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Get('logs')
  @RequirePermissions('platform.tenants.manage', 'tenant.settings.manage')
  async logs(@CurrentUser() user: { role: string; orgId?: string | null }, @Query('limit') limit?: string) {
    const take = limit ? parseInt(limit, 10) : 100;
    const data =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? await this.audit.listForPlatform(take)
        : await this.audit.listForTenant(user.orgId ?? null, user.role, take);
    return { success: true, data, error: null };
  }

  @Get('export.csv')
  @RequirePermissions('platform.tenants.manage', 'tenant.settings.manage')
  @Header('content-type', 'text/csv; charset=utf-8')
  async exportCsv(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Query('limit') limit: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const take = limit ? parseInt(limit, 10) : 2000;
    const csv = await this.audit.exportCsv({
      role: user.role,
      ...(user.orgId !== undefined ? { orgId: user.orgId } : {}),
      limit: Number.isFinite(take) ? take : 2000,
    });
    reply.header('content-disposition', 'attachment; filename="audit-export.csv"');
    return csv;
  }
}
