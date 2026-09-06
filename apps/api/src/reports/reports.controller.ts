import { Controller, Get, Header, Query, Res, UseGuards, Inject } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ReportsService } from './reports.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('reports.tenant', 'platform.reports.cross_tenant')
export class ReportsController {
  constructor(@Inject(ReportsService) private readonly reports: ReportsService) {}

  @Get('summary')
  async summary(
    @CurrentUser() user: any,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return {
      success: true,
      data: await this.reports.summary(user.orgId, user.role, from, to),
      error: null,
    };
  }

  @Get('export/calls.csv')
  @Header('content-type', 'text/csv; charset=utf-8')
  async exportCalls(
    @CurrentUser() user: any,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const csv = await this.reports.exportCallsCsv(user.orgId, user.role, from, to);
    reply.header('content-disposition', 'attachment; filename="calls-export.csv"');
    return csv;
  }

  @Get('export/agents.csv')
  @Header('content-type', 'text/csv; charset=utf-8')
  async exportAgents(
    @CurrentUser() user: any,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const csv = await this.reports.exportAgentsCsv(user.orgId, user.role, from, to);
    reply.header('content-disposition', 'attachment; filename="agents-export.csv"');
    return csv;
  }
}
