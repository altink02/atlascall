-- P1: daily/monthly spend caps on Organization
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "dailySpendLimitCents" INTEGER;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "monthlySpendLimitCents" INTEGER;
