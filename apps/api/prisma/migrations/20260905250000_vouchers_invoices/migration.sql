-- P2: vouchers + invoices
DO $$ BEGIN
  CREATE TYPE "VoucherStatus" AS ENUM ('active', 'disabled', 'exhausted');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "InvoiceStatus" AS ENUM ('draft', 'issued', 'paid', 'void');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Voucher" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "creditCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "maxRedemptions" INTEGER NOT NULL DEFAULT 1,
  "redemptionCount" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3),
  "organizationId" TEXT,
  "planCode" TEXT,
  "status" "VoucherStatus" NOT NULL DEFAULT 'active',
  "description" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Voucher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Voucher_code_key" ON "Voucher"("code");
CREATE INDEX IF NOT EXISTS "Voucher_status_expiresAt_idx" ON "Voucher"("status", "expiresAt");

CREATE TABLE IF NOT EXISTS "VoucherRedemption" (
  "id" TEXT NOT NULL,
  "voucherId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "redeemedById" TEXT,
  "walletTxnId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VoucherRedemption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "VoucherRedemption_idempotencyKey_key" ON "VoucherRedemption"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "VoucherRedemption_voucherId_organizationId_key"
  ON "VoucherRedemption"("voucherId", "organizationId");
CREATE INDEX IF NOT EXISTS "VoucherRedemption_organizationId_createdAt_idx"
  ON "VoucherRedemption"("organizationId", "createdAt");
ALTER TABLE "VoucherRedemption"
  DROP CONSTRAINT IF EXISTS "VoucherRedemption_voucherId_fkey";
ALTER TABLE "VoucherRedemption"
  ADD CONSTRAINT "VoucherRedemption_voucherId_fkey"
  FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VoucherRedemption"
  DROP CONSTRAINT IF EXISTS "VoucherRedemption_organizationId_fkey";
ALTER TABLE "VoucherRedemption"
  ADD CONSTRAINT "VoucherRedemption_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "Invoice" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "status" "InvoiceStatus" NOT NULL DEFAULT 'draft',
  "currency" TEXT NOT NULL DEFAULT 'EUR',
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "subtotalCents" INTEGER NOT NULL DEFAULT 0,
  "usageCents" INTEGER NOT NULL DEFAULT 0,
  "planFeeCents" INTEGER NOT NULL DEFAULT 0,
  "creditsCents" INTEGER NOT NULL DEFAULT 0,
  "taxCents" INTEGER NOT NULL DEFAULT 0,
  "totalCents" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "lineItems" JSONB,
  "paidAt" TIMESTAMP(3),
  "voidedAt" TIMESTAMP(3),
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_number_key" ON "Invoice"("number");
CREATE INDEX IF NOT EXISTS "Invoice_organizationId_createdAt_idx" ON "Invoice"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "Invoice_status_createdAt_idx" ON "Invoice"("status", "createdAt");
ALTER TABLE "Invoice"
  DROP CONSTRAINT IF EXISTS "Invoice_organizationId_fkey";
ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
