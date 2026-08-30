import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { ComplianceService } from './compliance.service.js';
import { TelephonyService } from '../telephony/telephony.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('compliance')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ComplianceController {
  constructor(
    @Inject(ComplianceService) private readonly compliance: ComplianceService,
    @Inject(TelephonyService) private readonly telephony: TelephonyService,
  ) {}

  @Get('suppressions')
  @RequirePermissions('tenant.settings.manage', 'tenant.campaigns.manage')
  async list(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.compliance.listSuppressions(user.orgId, user.role),
      error: null,
    };
  }

  @Post('suppressions')
  @RequirePermissions('tenant.settings.manage', 'tenant.campaigns.manage')
  async add(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.compliance.addSuppression(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Post('suppressions/bulk')
  @RequirePermissions('tenant.settings.manage', 'tenant.campaigns.manage')
  async bulk(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.compliance.bulkAdd(user.sub, user.orgId, user.role, body),
      error: null,
    };
  }

  @Delete('suppressions/:id')
  @RequirePermissions('tenant.settings.manage', 'tenant.campaigns.manage')
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.compliance.removeSuppression(id, user.orgId, user.role),
      error: null,
    };
  }

  @Post('check')
  @RequirePermissions('agent.autodial', 'agent.desktop', 'tenant.campaigns.manage')
  async check(@CurrentUser() user: any, @Body() body: unknown) {
    const health = await this.telephony.provider.healthCheck();
    const telephonyHealthy = health.status === 'healthy' || health.status === 'degraded';
    return {
      success: true,
      data: await this.compliance.checkEligibility(user.orgId, user.role, body, telephonyHealthy),
      error: null,
    };
  }
}
