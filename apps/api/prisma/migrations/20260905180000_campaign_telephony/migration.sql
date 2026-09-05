ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "integrationId" TEXT;
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "callerIdId" TEXT;

CREATE INDEX IF NOT EXISTS "Campaign_integrationId_idx" ON "Campaign"("integrationId");
CREATE INDEX IF NOT EXISTS "Campaign_callerIdId_idx" ON "Campaign"("callerIdId");
