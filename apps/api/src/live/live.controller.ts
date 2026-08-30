import { Controller, Get, UseGuards, Inject } from '@nestjs/common';
import { LiveService } from './live.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('live')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('ops.live.view')
export class LiveController {
  constructor(@Inject(LiveService) private readonly live: LiveService) {}

  @Get('wallboard')
  async wallboard(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.live.wallboard(user.orgId, user.role),
      error: null,
    };
  }
}
