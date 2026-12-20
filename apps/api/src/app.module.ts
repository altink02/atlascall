import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Reflector } from '@nestjs/core';
import { HealthModule } from './health/health.module.js';
import { BillingModule } from './billing/billing.module.js';
import { NumbersModule } from './numbers/numbers.module.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { TelephonyModule } from './telephony/telephony.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { CallsModule } from './calls/calls.module.js';
import { CallerIdsModule } from './caller-ids/caller-ids.module.js';
import { SupportModule } from './support/support.module.js';
import { ScriptsModule } from './scripts/scripts.module.js';
import { PlatformModule } from './platform/platform.module.js';
import { CallbacksModule } from './callbacks/callbacks.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { CampaignsModule } from './campaigns/campaigns.module.js';
import { ComplianceModule } from './compliance/compliance.module.js';
import { DialerModule } from './dialer/dialer.module.js';
import { LiveModule } from './live/live.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RecordingsModule } from './recordings/recordings.module.js';
import { AuditModule } from './audit/audit.module.js';
import { TeamsModule } from './teams/teams.module.js';
import { WalletModule } from './wallet/wallet.module.js';
import { RatesModule } from './rates/rates.module.js';
import { ApiKeysModule } from './api-keys/api-keys.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module.js';
import { VouchersModule } from './vouchers/vouchers.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { EmailModule } from './email/email.module.js';
import { SalesModule } from './sales/sales.module.js';
import { PlatformSettingsModule } from './platform-settings/platform-settings.module.js';
import { ApiExceptionFilter } from './common/filters/http-exception.filter.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { PrismaClient } from '@prisma/client';
import { prisma } from './common/prisma.js';

@Module({
  imports: [
    AuthModule,
    IntegrationsModule,
    EmailModule,
    OrganizationsModule,
    HealthModule,
    BillingModule,
    WalletModule,
    RatesModule,
    ApiKeysModule,
    WebhooksModule,
    FeatureFlagsModule,
    VouchersModule,
    InvoicesModule,
    JobsModule,
    NumbersModule,
    IntegrationsModule,
    TelephonyModule,
    LeadsModule,
    SalesModule,
    PlatformSettingsModule,
    UsersModule,
    CallsModule,
    CallerIdsModule,
    TeamsModule,
    SupportModule,
    ScriptsModule,
    PlatformModule,
    CallbacksModule,
    NotificationsModule,
    CampaignsModule,
    ComplianceModule,
    DialerModule,
    LiveModule,
    ReportsModule,
    RecordingsModule,
    AuditModule,
  ],
  providers: [
    Reflector,
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    // Default-deny: every route requires a valid JWT/API key unless marked @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: PrismaClient, useValue: prisma },
  ],
})
export class AppModule {}
