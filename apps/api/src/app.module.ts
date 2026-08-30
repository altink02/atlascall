import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { HealthModule } from './health/health.module.js';
import { BillingModule } from './billing/billing.module.js';
import { NumbersModule } from './numbers/numbers.module.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { TelephonyModule } from './telephony/telephony.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { CallsModule } from './calls/calls.module.js';
import { SupportModule } from './support/support.module.js';
import { ScriptsModule } from './scripts/scripts.module.js';
import { ApiExceptionFilter } from './common/filters/http-exception.filter.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Module({
  imports: [
    AuthModule,
    HealthModule,
    BillingModule,
    NumbersModule,
    IntegrationsModule,
    TelephonyModule,
    LeadsModule,
    UsersModule,
    CallsModule,
    SupportModule,
    ScriptsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: PrismaClient, useValue: prisma },
  ],
})
export class AppModule {}
