-- P2: feature flags
CREATE TABLE IF NOT EXISTS "FeatureFlag" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "description" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FeatureFlag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FeatureFlag_key_key" ON "FeatureFlag"("key");

CREATE TABLE IF NOT EXISTS "FeatureFlagOrgOverride" (
  "id" TEXT NOT NULL,
  "flagId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FeatureFlagOrgOverride_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FeatureFlagOrgOverride_flagId_organizationId_key"
  ON "FeatureFlagOrgOverride"("flagId", "organizationId");
CREATE INDEX IF NOT EXISTS "FeatureFlagOrgOverride_organizationId_idx"
  ON "FeatureFlagOrgOverride"("organizationId");
ALTER TABLE "FeatureFlagOrgOverride"
  DROP CONSTRAINT IF EXISTS "FeatureFlagOrgOverride_flagId_fkey";
ALTER TABLE "FeatureFlagOrgOverride"
  ADD CONSTRAINT "FeatureFlagOrgOverride_flagId_fkey"
  FOREIGN KEY ("flagId") REFERENCES "FeatureFlag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "FeatureFlag" ("id", "key", "description", "enabled", "createdAt", "updatedAt")
VALUES
  ('ff_api_keys', 'api_keys', 'Allow tenants to create API keys', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ff_webhooks', 'webhooks', 'Allow tenants to manage webhooks', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ff_bulk_import', 'bulk_lead_import', 'Allow CSV lead import', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ff_sales_crm', 'sales_crm', 'Enable sales CRM module (when API exists)', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
