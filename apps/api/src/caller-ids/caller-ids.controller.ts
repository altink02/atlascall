import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CallerIdsService } from './caller-ids.service.js';

type RequestUser = {
  role: string;
  orgId?: string | null;
};

@Controller('caller-ids')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CallerIdsController {
  constructor(@Inject(CallerIdsService) private readonly callerIds: CallerIdsService) {}

  @Get()
  @RequirePermissions('ops.calls.view', 'agent.dial')
  async list(@CurrentUser() user: RequestUser, @Query() query: unknown) {
    return {
      success: true,
      data: await this.callerIds.list(user.role, user.orgId ?? null, query),
      error: null,
    };
  }

  @Post()
  @RequirePermissions('tenant.telephony.manage')
  async create(@CurrentUser() user: RequestUser, @Body() body: unknown) {
    return {
      success: true,
      data: await this.callerIds.create(user.role, user.orgId ?? null, body),
      error: null,
    };
  }

  @Patch(':id')
  @RequirePermissions('tenant.telephony.manage')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
    @Body() body: unknown,
  ) {
    return {
      success: true,
      data: await this.callerIds.update(id, user.role, user.orgId ?? null, body),
      error: null,
    };
  }

  @Delete(':id')
  @RequirePermissions('tenant.telephony.manage')
  async delete(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return {
      success: true,
      data: await this.callerIds.delete(id, user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Post(':id/default')
  @RequirePermissions('tenant.telephony.manage')
  async setDefault(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return {
      success: true,
      data: await this.callerIds.setDefault(id, user.role, user.orgId ?? null),
      error: null,
    };
  }
}
