import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Req, Inject } from '@nestjs/common';
import { LeadsService } from './leads.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('leads')
@UseGuards(JwtAuthGuard)
export class LeadsController {
  constructor(@Inject(LeadsService) private readonly leads: LeadsService) {}

  @Get()
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return { success: true, data: await this.leads.list(user.sub, user.orgId, user.role, query), error: null };
  }

  @Get(':id')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.get(id, user.sub, user.orgId, user.role), error: null };
  }

  @Get(':id/history')
  async history(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.getHistory(id, user.sub, user.orgId, user.role), error: null };
  }

  @Post()
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    return { success: true, data: await this.leads.create(user.sub, user.orgId, user.role, body), error: null };
  }

  @Put(':id')
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return { success: true, data: await this.leads.update(id, user.sub, user.orgId, user.role, body), error: null };
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.delete(id, user.sub, user.orgId, user.role), error: null };
  }

  @Post(':id/notes')
  async addNote(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { note: string }) {
    return { success: true, data: await this.leads.addNote(id, user.sub, user.orgId, user.role, body.note), error: null };
  }

  @Post('import')
  async importCsv(@CurrentUser() user: any, @Body() body: { csvContent: string; columnMapping: Record<string, string> }) {
    return { success: true, data: await this.leads.importCsv(user.sub, user.orgId, body.csvContent, body.columnMapping), error: null };
  }

  @Get('import/:jobId')
  async importStatus(@Param('jobId') jobId: string, @CurrentUser() user: any) {
    return { success: true, data: await this.leads.getImportStatus(jobId, user.sub, user.orgId, user.role), error: null };
  }
}
