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
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { CampaignsService } from './campaigns.service.js';
import { EmergencyStopService } from './emergency-stop.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

const EmergencyStopBodySchema = z.object({
  reason: z.string().min(3).max(500).optional(),
  organizationId: z.string().min(1).optional(),
});

@Controller('campaigns')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CampaignsController {
  constructor(
    @Inject(CampaignsService) private readonly campaigns: CampaignsService,
    @Inject(EmergencyStopService) private readonly emergency: EmergencyStopService,
  ) {}

  @Get()
  @RequirePermissions('tenant.campaigns.manage', 'tenant.leads.manage', 'ops.live.view', 'agent.desktop')
  async list(@CurrentUser() user: any, @Query() query: unknown) {
    return {
      success: true,
      data: await this.campaigns.list(user.orgId, user.role, query, user.sub),
      error: null,
    };
  }

  /** Static paths must be registered before `:id` routes. */
  @Get('emergency-status')
  @RequirePermissions('tenant.campaigns.manage', 'ops.live.view', 'agent.desktop')
  async emergencyStatus(@CurrentUser() user: any, @Query('organizationId') organizationId?: string) {
    const orgId = this.resolveOrgId(user, organizationId);
    this.emergency.assertOrgAccess(user.role, user.orgId, orgId);
    return {
      success: true,
      data: await this.emergency.status(orgId),
      error: null,
    };
  }

  @Post('emergency-stop')
  @RequirePermissions('tenant.campaigns.manage')
  async emergencyStop(@CurrentUser() user: any, @Body() body: unknown) {
    const parsed = EmergencyStopBodySchema.parse(body ?? {});
    const orgId = this.resolveOrgId(user, parsed.organizationId);
    this.emergency.assertOrgAccess(user.role, user.orgId, orgId);
    return {
      success: true,
      data: await this.emergency.activate({
        organizationId: orgId,
        userId: user.sub,
        userEmail: user.email,
        ...(parsed.reason ? { reason: parsed.reason } : {}),
      }),
      error: null,
    };
  }

  @Post('emergency-resume')
  @RequirePermissions('tenant.campaigns.manage')
  async emergencyResume(@CurrentUser() user: any, @Body() body: unknown) {
    const parsed = EmergencyStopBodySchema.omit({ reason: true }).parse(body ?? {});
    const orgId = this.resolveOrgId(user, parsed.organizationId);
    this.emergency.assertOrgAccess(user.role, user.orgId, orgId);
    return {
      success: true,
      data: await this.emergency.resume({
        organizationId: orgId,
        userId: user.sub,
        userEmail: user.email,
      }),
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

  private resolveOrgId(user: { orgId?: string | null; role: string }, override?: string): string {
    if (user.role === 'PLATFORM_SUPER_ADMIN' && override) return override;
    if (user.orgId) return user.orgId;
    if (override) return override;
    throw new BadRequestException({
      code: 'NO_ORG',
      message: 'Organization required for emergency stop (platform admins may pass organizationId).',
    });
  }
}
