import { Controller, Get, Param, Query, Res, UseGuards, Inject } from '@nestjs/common';
import type { Response } from 'express';
import { RecordingsService } from './recordings.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';

@Controller('recordings')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RecordingsController {
  constructor(@Inject(RecordingsService) private readonly recordings: RecordingsService) {}

  @Get()
  @RequirePermissions('ops.recordings.review', 'reports.tenant')
  async list(
    @CurrentUser() user: any,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const filter: { from?: string; to?: string } = {};
    if (from) filter.from = from;
    if (to) filter.to = to;
    return {
      success: true,
      data: await this.recordings.list(user.orgId, user.role, filter),
      error: null,
    };
  }

  @Get('policy')
  @RequirePermissions('ops.recordings.review', 'reports.tenant', 'tenant.settings.manage')
  async policy(@CurrentUser() user: { orgId?: string | null }) {
    return { success: true, data: await this.recordings.retentionPolicy(user.orgId ?? null), error: null };
  }

  @Get(':id/playback')
  @RequirePermissions('ops.recordings.review', 'reports.tenant')
  async playback(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.recordings.getPlayback(id, user.orgId, user.role),
      error: null,
    };
  }

  /** Signed URL stream — no JWT (audio element); HMAC + expiry enforced. */
  @Public()
  @Get(':id/stream')
  async stream(
    @Param('id') id: string,
    @Query('expires') expires: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    await this.recordings.streamPublic(id, expires, sig, res);
  }

  @Get(':id')
  @RequirePermissions('ops.recordings.review', 'reports.tenant')
  async get(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.recordings.get(id, user.orgId, user.role),
      error: null,
    };
  }
}
