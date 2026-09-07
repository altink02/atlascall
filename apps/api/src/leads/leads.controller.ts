import { BadRequestException, Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Inject, Header, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { LeadsService } from './leads.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';

const READ_PERMS = ['agent.desktop', 'agent.autodial', 'tenant.leads.manage', 'ops.live.view'] as const;
const MANAGE_PERMS = ['tenant.leads.manage'] as const;

@Controller('leads')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LeadsController {
  constructor(
    @Inject(LeadsService) private readonly leads: LeadsService,
    @Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService,
  ) {}

  @Get()
  @RequirePermissions(...READ_PERMS)
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return { success: true, data: await this.leads.list(user.sub, user.orgId, user.role, query), error: null };
  }

  @Get('export.csv')
  @RequirePermissions(...MANAGE_PERMS)
  @Header('content-type', 'text/csv; charset=utf-8')
  async exportCsv(
    @CurrentUser() user: any,
    @Query() query: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const csv = await this.leads.exportCsv(user.sub, user.orgId, user.role, query);
    reply.header('content-disposition', 'attachment; filename="leads-export.csv"');
    return csv;
  }

  @Get('imports/history')
  @RequirePermissions(...MANAGE_PERMS)
  async importHistory(@CurrentUser() user: any) {
    return { success: true, data: await this.leads.listImportJobs(user.orgId, user.role), error: null };
  }

  @Post('import/validate')
  @RequirePermissions(...MANAGE_PERMS)
  async validateImport(
    @CurrentUser() user: any,
    @Body() body: { csvContent: string; columnMapping: Record<string, string> },
  ) {
    await this.flags.assertEnabled('bulk_lead_import', user.orgId);
    if (!body?.csvContent || !body?.columnMapping) {
      throw new BadRequestException({
        code: 'INVALID_BODY',
        message: 'csvContent and columnMapping are required',
      });
    }
    return {
      success: true,
      data: await this.leads.validateImport(user.orgId, user.role, body.csvContent, body.columnMapping),
      error: null,
    };
  }

  @Get('import/:jobId')
  @RequirePermissions(...MANAGE_PERMS)
  async importStatus(@Param('jobId') jobId: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.getImportStatus(jobId, user.sub, user.orgId, user.role), error: null };
  }

  @Get(':id')
  @RequirePermissions(...READ_PERMS)
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.get(id, user.sub, user.orgId, user.role), error: null };
  }

  @Get(':id/history')
  @RequirePermissions(...READ_PERMS)
  async history(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.getHistory(id, user.sub, user.orgId, user.role), error: null };
  }

  @Post('import')
  @RequirePermissions(...MANAGE_PERMS)
  async importCsv(@CurrentUser() user: any, @Body() body: { csvContent: string; columnMapping: Record<string, string> }) {
    await this.flags.assertEnabled('bulk_lead_import', user.orgId);
    return { success: true, data: await this.leads.importCsv(user.sub, user.orgId, body.csvContent, body.columnMapping), error: null };
  }

  @Post('bulk')
  @RequirePermissions(...MANAGE_PERMS)
  async bulk(@CurrentUser() user: any, @Body() body: unknown) {
    return { success: true, data: await this.leads.bulkAction(user.sub, user.orgId, user.role, body as { action: string; leadIds: string[]; tags?: string[] }), error: null };
  }

  @Post()
  @RequirePermissions(...MANAGE_PERMS)
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    return { success: true, data: await this.leads.create(user.sub, user.orgId, user.role, body), error: null };
  }

  @Put(':id')
  @RequirePermissions(...MANAGE_PERMS)
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return { success: true, data: await this.leads.update(id, user.sub, user.orgId, user.role, body), error: null };
  }

  @Delete(':id')
  @RequirePermissions(...MANAGE_PERMS)
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.delete(id, user.sub, user.orgId, user.role), error: null };
  }

  @Post(':id/notes')
  @RequirePermissions(...READ_PERMS)
  async addNote(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    const parsed = z.object({ note: z.string().trim().min(1).max(5000) }).safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_NOTE', message: 'note is required (1–5000 chars)' });
    }
    return {
      success: true,
      data: await this.leads.addNote(id, user.sub, user.orgId, user.role, parsed.data.note),
      error: null,
    };
  }
}
