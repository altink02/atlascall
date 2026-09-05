import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { TeamsService } from './teams.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('teams')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TeamsController {
  constructor(@Inject(TeamsService) private readonly teams: TeamsService) {}

  @Get()
  @RequirePermissions('ops.live.view', 'tenant.teams.manage')
  async list(@CurrentUser() user: any, @Query('orgId') orgId?: string) {
    return {
      success: true,
      data: await this.teams.list(user.role, user.orgId ?? null, orgId),
      error: null,
    };
  }

  @Post()
  @RequirePermissions('tenant.teams.manage')
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.teams.create(user.role, user.orgId ?? null, body),
      error: null,
    };
  }

  @Get(':id')
  @RequirePermissions('ops.live.view', 'tenant.teams.manage')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.teams.get(id, user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Patch(':id')
  @RequirePermissions('tenant.teams.manage')
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.teams.update(id, user.role, user.orgId ?? null, body),
      error: null,
    };
  }

  @Delete(':id')
  @RequirePermissions('tenant.teams.manage')
  async delete(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.teams.delete(id, user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Post(':id/members')
  @RequirePermissions('tenant.teams.manage')
  async addMember(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    return {
      success: true,
      data: await this.teams.addMember(id, user.role, user.orgId ?? null, body),
      error: null,
    };
  }

  @Delete(':id/members/:userId')
  @RequirePermissions('tenant.teams.manage')
  async removeMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() user: any,
  ) {
    return {
      success: true,
      data: await this.teams.removeMember(id, userId, user.role, user.orgId ?? null),
      error: null,
    };
  }
}
