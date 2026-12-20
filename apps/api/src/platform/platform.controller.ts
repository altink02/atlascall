import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PlatformService } from './platform.service.js';
import { BillingApprovalService } from '../billing/billing-approval.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import {
  CreateTenantSchema,
  PlatformCreateUserSchema,
  PlatformUpdateUserSchema,
  QuotaOverrideSchema,
  GrantPackageSchema,
  RejectRegistrationSchema,
  ResetPasswordSchema,
  UpdateOrganizationSchema,
} from './dto/platform.dto.js';
import type { BillingApprovalStatus } from '@prisma/client';
import { assertNotImpersonating } from '../common/impersonation.js';
import { zodErrorMessage } from '../common/zod-validation.js';

function parseOrThrow<T>(
  schema: {
    safeParse: (v: unknown) => {
      success: boolean;
      data?: T;
      error?: { errors: { message: string }[] };
    };
  },
  body: unknown,
): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    const message = zodErrorMessage(result.error);
    throw new BadRequestException({ code: 'VALIDATION_ERROR', message });
  }
  return result.data as T;
}

@Controller('platform')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('platform.tenants.manage')
export class PlatformController {
  constructor(
    @Inject(PlatformService) private readonly platform: PlatformService,
    @Inject(BillingApprovalService) private readonly billingApprovals: BillingApprovalService,
  ) {}

  @Get('registrations')
  async registrations(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.platform.listPendingRegistrations(user.role),
      error: null,
    };
  }

  @Post('registrations/:userId/approve')
  async approve(@CurrentUser() user: any, @Param('userId') userId: string) {
    return {
      success: true,
      data: await this.platform.approveRegistration(user.role, user.sub, userId),
      error: null,
    };
  }

  @Post('registrations/:userId/reject')
  async reject(
    @CurrentUser() user: any,
    @Param('userId') userId: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(RejectRegistrationSchema, body);
    return {
      success: true,
      data: await this.platform.rejectRegistration(user.role, user.sub, userId, dto.reason),
      error: null,
    };
  }

  @Get('organizations')
  async organizations(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.platform.listOrganizations(user.role),
      error: null,
    };
  }

  @Patch('organizations/:id')
  async updateOrg(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(UpdateOrganizationSchema, body);
    return {
      success: true,
      data: await this.platform.updateOrganization(user.role, user.sub, id, dto),
      error: null,
    };
  }

  @Get('users')
  async users(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.platform.listAllUsers(user.role),
      error: null,
    };
  }

  @Patch('users/:id')
  async updateUser(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(PlatformUpdateUserSchema, body);
    return {
      success: true,
      data: await this.platform.updateUser(user.role, user.sub, id, dto),
      error: null,
    };
  }

  @Post('users/:id/reset-password')
  async resetPassword(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(ResetPasswordSchema, body);
    return {
      success: true,
      data: await this.platform.resetUserPassword(user.role, user.sub, id, dto),
      error: null,
    };
  }

  @Post('users/:id/force-logout')
  async forceLogout(@CurrentUser() user: any, @Param('id') id: string) {
    return {
      success: true,
      data: await this.platform.forceLogout(user.role, user.sub, id),
      error: null,
    };
  }

  @Post('users/:id/impersonate')
  async impersonate(@CurrentUser() user: any, @Param('id') id: string) {
    return {
      success: true,
      data: await this.platform.impersonate(user.role, user.sub, id),
      error: null,
    };
  }

  @Post('tenants')
  async createTenant(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = parseOrThrow(CreateTenantSchema, body);
    return {
      success: true,
      data: await this.platform.createTenant(user.role, user.sub, dto),
      error: null,
    };
  }

  @Post('users')
  async createUser(@CurrentUser() user: any, @Body() body: unknown) {
    const dto = parseOrThrow(PlatformCreateUserSchema, body);
    return {
      success: true,
      data: await this.platform.createUser(user.role, user.sub, dto),
      error: null,
    };
  }

  @Get('organizations/:id/quotas')
  async quotas(@CurrentUser() user: any, @Param('id') id: string) {
    return {
      success: true,
      data: await this.platform.listQuotas(user.role, id),
      error: null,
    };
  }

  @Post('organizations/:id/quotas')
  async setQuota(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(QuotaOverrideSchema, body);
    return {
      success: true,
      data: await this.platform.setQuotaOverride(user.role, user.sub, id, dto),
      error: null,
    };
  }

  @Get('overview')
  async overview(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.platform.platformOverview(user.role),
      error: null,
    };
  }

  @Post('organizations/:id/packages')
  async grantPackage(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseOrThrow(GrantPackageSchema, body);
    return {
      success: true,
      data: await this.platform.grantPackageMinutes(user.role, user.sub, id, dto),
      error: null,
    };
  }

  @Get('billing-approvals')
  @RequirePermissions('platform.billing.manage', 'platform.tenants.manage')
  async listBillingApprovals(@Query('status') status?: BillingApprovalStatus) {
    return {
      success: true,
      data: await this.billingApprovals.listPlatform(status),
      error: null,
    };
  }

  @Post('billing-approvals/:id/approve')
  @RequirePermissions('platform.billing.manage', 'platform.tenants.manage')
  async approveBilling(
    @CurrentUser() user: { sub: string; impersonatorId?: string },
    @Param('id') id: string,
    @Body() body: { reviewNote?: string; paymentRef?: string },
  ) {
    assertNotImpersonating(user);
    return {
      success: true,
      data: await this.billingApprovals.approve(id, user.sub, body),
      error: null,
    };
  }

  @Post('billing-approvals/:id/reject')
  @RequirePermissions('platform.billing.manage', 'platform.tenants.manage')
  async rejectBilling(
    @CurrentUser() user: { sub: string; impersonatorId?: string },
    @Param('id') id: string,
    @Body() body: { reviewNote?: string },
  ) {
    assertNotImpersonating(user);
    return {
      success: true,
      data: await this.billingApprovals.reject(id, user.sub, body.reviewNote),
      error: null,
    };
  }

  @Post('billing-approvals/:id/mark-paid')
  @RequirePermissions('platform.billing.manage', 'platform.tenants.manage')
  async markBillingPaid(
    @CurrentUser() user: { sub: string; impersonatorId?: string },
    @Param('id') id: string,
    @Body() body: { paymentRef: string },
  ) {
    assertNotImpersonating(user);
    if (!body.paymentRef?.trim()) {
      throw new BadRequestException({ code: 'PAYMENT_REF_REQUIRED', message: 'paymentRef required' });
    }
    return {
      success: true,
      data: await this.billingApprovals.markPaidManual(id, user.sub, body.paymentRef),
      error: null,
    };
  }
}

