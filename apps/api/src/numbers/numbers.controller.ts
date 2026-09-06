import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { assertOutboundCliAllowed } from '@atlascall/numbers';
import { NumbersService } from './numbers.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { assertNotImpersonating } from '../common/impersonation.js';

@Controller('numbers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NumbersController {
  constructor(@Inject(NumbersService) private readonly numbers: NumbersService) {}

  @Get('catalog')
  @RequirePermissions('tenant.numbers.assign', 'platform.numbers.global')
  async catalog(
    @Query('country') country = 'FR',
    @Query('contains') contains?: string,
  ) {
    return this.numbers.catalog(country, contains);
  }

  @Get('assigned')
  @RequirePermissions('tenant.numbers.assign', 'platform.numbers.global', 'tenant.settings.manage')
  async assigned(@CurrentUser() user: any, @Query('organizationId') organizationId?: string) {
    const org =
      user.role === 'PLATFORM_SUPER_ADMIN' && organizationId
        ? organizationId
        : user.orgId ?? this.numbers.defaultOrgId();
    if (user.role !== 'PLATFORM_SUPER_ADMIN' && organizationId && organizationId !== user.orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return this.numbers.assigned(org);
  }

  @Get('providers')
  @RequirePermissions('platform.integrations.manage', 'tenant.settings.manage')
  providers() {
    return { items: this.numbers.providerReadiness() };
  }

  @Get('health')
  @RequirePermissions('tenant.settings.manage', 'platform.numbers.global')
  async health() {
    return this.numbers.health();
  }

  @Post('purchase')
  @RequirePermissions('tenant.numbers.assign', 'platform.numbers.global')
  async purchase(
    @CurrentUser() user: any,
    @Body() body: { providerNumberId?: string; organizationId?: string },
  ) {
    assertNotImpersonating(user);
    if (!body.providerNumberId) {
      throw new BadRequestException('providerNumberId required');
    }
    const org =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? body.organizationId ?? user.orgId ?? this.numbers.defaultOrgId()
        : user.orgId ?? this.numbers.defaultOrgId();
    if (user.role !== 'PLATFORM_SUPER_ADMIN' && body.organizationId && body.organizationId !== user.orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    const result = await this.numbers.purchase(body.providerNumberId, org);
    try {
      assertOutboundCliAllowed(result.did);
    } catch (e) {
      throw new BadRequestException(String((e as Error).message));
    }
    return result;
  }

  /** Attach a wholesale / manually provisioned DID (no carrier purchase). */
  @Post('attach')
  @RequirePermissions('tenant.numbers.assign', 'platform.numbers.global')
  async attach(
    @CurrentUser() user: any,
    @Body()
    body: {
      e164?: string;
      organizationId?: string;
      label?: string;
      regionLabel?: string;
      monthlyPriceCents?: number;
      kind?: 'geographic' | 'mobile' | 'national' | 'tollfree';
      country?: string;
    },
  ) {
    assertNotImpersonating(user);
    if (!body.e164?.trim()) {
      throw new BadRequestException({ code: 'INVALID_E164', message: 'e164 required' });
    }
    const org =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? body.organizationId ?? user.orgId ?? this.numbers.defaultOrgId()
        : user.orgId ?? this.numbers.defaultOrgId();
    if (user.role !== 'PLATFORM_SUPER_ADMIN' && body.organizationId && body.organizationId !== user.orgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return this.numbers.attach({
      e164: body.e164,
      organizationId: org,
      actorUserId: user.sub,
      actorEmail: user.email,
      ...(body.label ? { label: body.label } : {}),
      ...(body.regionLabel ? { regionLabel: body.regionLabel } : {}),
      ...(body.monthlyPriceCents !== undefined ? { monthlyPriceCents: body.monthlyPriceCents } : {}),
      ...(body.kind ? { kind: body.kind } : {}),
      ...(body.country ? { country: body.country } : {}),
    });
  }

  @Post(':id/release')
  @RequirePermissions('tenant.numbers.assign', 'platform.numbers.global')
  async release(@Param('id') id: string, @CurrentUser() user: any) {
    assertNotImpersonating(user);
    return this.numbers.release(id, user.orgId ?? null, user.role);
  }
}
