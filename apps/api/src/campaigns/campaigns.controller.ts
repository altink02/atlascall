import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { CampaignsService } from './campaigns.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('campaigns')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CampaignsController {
  constructor(@Inject(CampaignsService) private readonly campaigns: CampaignsService) {}

  @Get()
  @RequirePermissions('tenant.campaigns.manage', 'tenant.leads.manage', 'ops.live.view', 'agent.desktop')
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return {
      success: true,
      data: await this.campaigns.list(user.orgId, user.role, query, user.sub),
      error: null,
    };
  }

  @Get(':id')
  @RequirePermissions('tenant.campaigns.manage', 'tenant.leads.manage', 'ops.live.view', 'agent.desktop')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.campaigns.get(id, user.orgId, user.role, user.sub),
      error: null,
    };
  }

  @Get(':id/validate')
  @RequirePermissions('tenant.campaigns.manage')
  async validate(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.campaigns.validateForStart(id, user.orgId, user.role),
      error: null,
    };
  }

  @Post()
  @RequirePermissions('tenant.campaigns.manage')
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.campaigns.create(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Put(':id')
  @RequirePermissions('tenant.campaigns.manage')
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.campaigns.update(id, user.orgId, user.role, body),
      error: null,
    };
  }

  @Patch(':id/action')
  @RequirePermissions('tenant.campaigns.manage')
  async action(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.campaigns.transition(id, user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post(':id/leads')
  @RequirePermissions('tenant.campaigns.manage')
  async assignLeads(@Param('id') id: string, @CurrentUser() user: any, @Body() body: { leadIds: string[] }) {
    return {
      success: true,
      data: await this.campaigns.assignLeads(id, user.orgId, user.role, body.leadIds),
      error: null,
    };
  }

  @Delete(':id')
  @RequirePermissions('tenant.campaigns.manage')
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.campaigns.delete(id, user.orgId, user.role),
      error: null,
    };
  }
}
