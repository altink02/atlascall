-- P0: wallet ledger, quotas, rates, org billing fields, call charges, audit org scope

-- Enums
CREATE TYPE "OrganizationStatus" AS ENUM ('active', 'trial', 'suspended', 'overdue', 'archived');
CREATE TYPE "BillingMode" AS ENUM ('subscription', 'prepaid', 'pay_per_use', 'hybrid');
CREATE TYPE "WalletStatus" AS ENUM ('active', 'frozen', 'closed');
CREATE TYPE "WalletTxnType" AS ENUM ('TOPUP', 'MANUAL_CREDIT', 'MANUAL_DEBIT', 'CALL_CHARGE', 'REFUND', 'ADJUSTMENT', 'BONUS', 'RESERVATION', 'RELEASE');
CREATE TYPE "CallChargeStatus" AS ENUM ('none', 'reserved', 'charged', 'released', 'failed');

-- Organization billing / profile fields
ALTER TABLE "Organization"
  ADD COLUMN IF NOT EXISTS "legalName" TEXT,
  ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'EUR',
  ADD COLUMN IF NOT EXISTS "contactEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "contactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "OrganizationStatus" NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS "billingMode" "BillingMode" NOT NULL DEFAULT 'hybrid',
  ADD COLUMN IF NOT EXISTS "suspensionReason" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "minBalanceCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lowBalanceThresholdCents" INTEGER NOT NULL DEFAULT 500,
  ADD COLUMN IF NOT EXISTS "creditLimitCents" INTEGER NOT NULL DEFAULT 0;

UPDATE "Organization" SET "status" = 'suspended' WHERE "manualSuspend" = true;

-- Plan quota fields
ALTER TABLE "Plan"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "maxAdmins" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "maxAgents" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS "maxManagers" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "maxCampaigns" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "maxConcurrentCalls" INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS "maxCallsPerDay" INTEGER NOT NULL DEFAULT -1,
  ADD COLUMN IF NOT EXISTS "maxCallsPerMonth" INTEGER NOT NULL DEFAULT -1,
  ADD COLUMN IF NOT EXISTS "billingMode" "BillingMode" NOT NULL DEFAULT 'hybrid',
  ADD COLUMN IF NOT EXISTS "overageEnabled" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Plan" SET
  "maxAdmins" = 1, "maxAgents" = 3, "maxManagers" = 1, "maxCampaigns" = 3, "maxConcurrentCalls" = 2
WHERE "code" = 'starter';
UPDATE "Plan" SET
  "maxAdmins" = 3, "maxAgents" = 10, "maxManagers" = 3, "maxCampaigns" = 10, "maxConcurrentCalls" = 10
WHERE "code" = 'growth';
UPDATE "Plan" SET
  "maxAdmins" = 10, "maxAgents" = 50, "maxManagers" = 10, "maxCampaigns" = 50, "maxConcurrentCalls" = 50
WHERE "code" = 'scale';
UPDATE "Plan" SET
  "maxAdmins" = -1, "maxAgents" = -1, "maxManagers" = -1, "maxCampaigns" = -1, "maxConcurrentCalls" = -1
WHERE "code" = 'enterprise';

-- Quota overrides
CREATE TABLE IF NOT EXISTS "TenantQuotaOverride" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "resource" TEXT NOT NULL,
  "limitValue" INTEGER NOT NULL,
  "softWarnPct" INTEGER NOT NULL DEFAULT 80,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantQuotaOverride_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TenantQuotaOverride_organizationId_resource_key" ON "TenantQuotaOverride"("organizationId", "resource");
CREATE INDEX IF NOT EXISTS "TenantQuotaOverride_organizationId_idx" ON "TenantQuotaOverride"("organizationId");
ALTER TABLE "TenantQuotaOverride"
  DROP CONSTRAINT IF EXISTS "TenantQuotaOverride_organizationId_fkey";
ALTER TABLE "TenantQuotaOverride"
  ADD CONSTRAINT "TenantQuotaOverride_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Wallet
CREATE TABLE IF NOT EXISTS "Wallet" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "balanceCents" INTEGER NOT NULL DEFAULT 0,
  "reservedCents" INTEGER NOT NULL DEFAULT 0,
  "status" "WalletStatus" NOT NULL DEFAULT 'active',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Wallet_organizationId_key" ON "Wallet"("organizationId");
CREATE INDEX IF NOT EXISTS "Wallet_status_idx" ON "Wallet"("status");
ALTER TABLE "Wallet"
  DROP CONSTRAINT IF EXISTS "Wallet_organizationId_fkey";
ALTER TABLE "Wallet"
  ADD CONSTRAINT "Wallet_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "WalletTransaction" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "type" "WalletTxnType" NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "balanceBeforeCents" INTEGER NOT NULL,
  "balanceAfterCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "referenceType" TEXT,
  "referenceId" TEXT,
  "description" TEXT,
  "metadata" JSONB,
  "createdById" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WalletTransaction_idempotencyKey_key" ON "WalletTransaction"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "WalletTransaction_walletId_createdAt_idx" ON "WalletTransaction"("walletId", "createdAt");
CREATE INDEX IF NOT EXISTS "WalletTransaction_referenceType_referenceId_idx" ON "WalletTransaction"("referenceType", "referenceId");
CREATE INDEX IF NOT EXISTS "WalletTransaction_type_createdAt_idx" ON "WalletTransaction"("type", "createdAt");
ALTER TABLE "WalletTransaction"
  DROP CONSTRAINT IF EXISTS "WalletTransaction_walletId_fkey";
ALTER TABLE "WalletTransaction"
  ADD CONSTRAINT "WalletTransaction_walletId_fkey"
  FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rates
CREATE TABLE IF NOT EXISTS "DestinationRate" (
  "id" TEXT NOT NULL,
  "prefix" TEXT NOT NULL,
  "country" TEXT,
  "destinationType" TEXT NOT NULL DEFAULT 'other',
  "buyMilliCentsPerMinute" INTEGER NOT NULL DEFAULT 0,
  "sellMilliCentsPerMinute" INTEGER NOT NULL,
  "connectionFeeMilliCents" INTEGER NOT NULL DEFAULT 0,
  "billingIncrementSec" INTEGER NOT NULL DEFAULT 60,
  "minChargeMilliCents" INTEGER NOT NULL DEFAULT 0,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DestinationRate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DestinationRate_prefix_enabled_idx" ON "DestinationRate"("prefix", "enabled");
CREATE INDEX IF NOT EXISTS "DestinationRate_country_enabled_idx" ON "DestinationRate"("country", "enabled");

-- Package minutes
CREATE TABLE IF NOT EXISTS "PackageMinuteBucket" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "destinationScope" TEXT NOT NULL DEFAULT '',
  "originalMinutes" INTEGER NOT NULL,
  "remainingMinutes" INTEGER NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PackageMinuteBucket_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PackageMinuteBucket_organizationId_priority_idx" ON "PackageMinuteBucket"("organizationId", "priority");
ALTER TABLE "PackageMinuteBucket"
  DROP CONSTRAINT IF EXISTS "PackageMinuteBucket_organizationId_fkey";
ALTER TABLE "PackageMinuteBucket"
  ADD CONSTRAINT "PackageMinuteBucket_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Call charge fields
ALTER TABLE "Call"
  ADD COLUMN IF NOT EXISTS "billableDurationSec" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "rateId" TEXT,
  ADD COLUMN IF NOT EXISTS "customerChargeCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "providerCostCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "chargeStatus" "CallChargeStatus" NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS "walletTxnId" TEXT,
  ADD COLUMN IF NOT EXISTS "reservationTxnId" TEXT;
CREATE INDEX IF NOT EXISTS "Call_chargeStatus_idx" ON "Call"("chargeStatus");

-- Audit org scope
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
CREATE INDEX IF NOT EXISTS "AuditLog_organizationId_createdAt_idx" ON "AuditLog"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- Seed default FR rates (idempotent by prefix+sell)
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_fr_fixed', '331', 'FR', 'fixed', 600, 900, 0, 60, 0, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_fr_fixed');
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_fr_fixed2', '332', 'FR', 'fixed', 600, 900, 0, 60, 0, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_fr_fixed2');
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_fr_mobile', '336', 'FR', 'mobile', 3500, 5000, 0, 60, 0, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_fr_mobile');
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_fr_mobile7', '337', 'FR', 'mobile', 3500, 5000, 0, 60, 0, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_fr_mobile7');
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_xk', '383', 'XK', 'mobile', 8000, 12000, 0, 60, 0, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_xk');
INSERT INTO "DestinationRate" ("id", "prefix", "country", "destinationType", "buyMilliCentsPerMinute", "sellMilliCentsPerMinute", "connectionFeeMilliCents", "billingIncrementSec", "minChargeMilliCents", "enabled")
SELECT 'rate_default', '+', NULL, 'other', 5000, 10000, 0, 60, 1000, true
WHERE NOT EXISTS (SELECT 1 FROM "DestinationRate" WHERE "id" = 'rate_default');

-- Backfill wallets for existing orgs
INSERT INTO "Wallet" ("id", "organizationId", "currency", "balanceCents", "reservedCents", "status", "createdAt", "updatedAt")
SELECT 'wal_' || o."id", o."id", COALESCE(o."currency", 'EUR'), 0, 0, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (SELECT 1 FROM "Wallet" w WHERE w."organizationId" = o."id");
