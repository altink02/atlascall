import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { UsersService } from './users.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateUserSchema, UpdateUserSchema } from './dto/users.dto.js';

@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('tenant.users.manage', 'platform.tenants.manage', 'tenant.teams.manage')
  async list(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.users.list(user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Post()
  @RequirePermissions('tenant.users.manage', 'platform.tenants.manage')
  async create(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = CreateUserSchema.parse(body);
    return {
      success: true,
      data: await this.users.create(user.role, user.orgId ?? null, dto),
      error: null,
    };
  }

  @Post(':id/resend-invite')
  @RequirePermissions('tenant.users.manage', 'platform.tenants.manage')
  async resendInvite(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.users.resendInvite(user.role, user.orgId ?? null, id),
      error: null,
    };
  }

  @Patch(':id')
  @RequirePermissions('tenant.users.manage', 'platform.tenants.manage')
  async update(@Param('id') id: string, @CurrentUser() user: any, @Body() body: unknown) {
    const dto = UpdateUserSchema.parse(body);
    return {
      success: true,
      data: await this.users.update(user.role, user.orgId ?? null, id, dto),
      error: null,
    };
  }
}
