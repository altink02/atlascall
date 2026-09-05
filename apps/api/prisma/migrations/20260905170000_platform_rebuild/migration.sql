-- Org-scoped integrations + teams + call diagnostics
ALTER TABLE "IntegrationConfig" ADD COLUMN IF NOT EXISTS "definitionId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "IntegrationConfig" ADD COLUMN IF NOT EXISTS "organizationId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "IntegrationConfig" ADD COLUMN IF NOT EXISTS "healthStatus" TEXT NOT NULL DEFAULT 'unknown';

UPDATE "IntegrationConfig" SET "definitionId" = "id" WHERE "definitionId" = '';

CREATE UNIQUE INDEX IF NOT EXISTS "IntegrationConfig_organizationId_definitionId_key"
  ON "IntegrationConfig"("organizationId", "definitionId");
CREATE INDEX IF NOT EXISTS "IntegrationConfig_organizationId_idx" ON "IntegrationConfig"("organizationId");
CREATE INDEX IF NOT EXISTS "IntegrationConfig_definitionId_idx" ON "IntegrationConfig"("definitionId");

CREATE TABLE IF NOT EXISTS "Team" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Team_organizationId_name_key" ON "Team"("organizationId", "name");
CREATE INDEX IF NOT EXISTS "Team_organizationId_idx" ON "Team"("organizationId");

CREATE TABLE IF NOT EXISTS "TeamMember" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'agent',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_teamId_userId_key" ON "TeamMember"("teamId", "userId");
CREATE INDEX IF NOT EXISTS "TeamMember_userId_idx" ON "TeamMember"("userId");

DO $$ BEGIN
  ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Call" ALTER COLUMN "leadId" DROP NOT NULL;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "provider" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "integrationId" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "providerCallId" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "requestId" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "diagnosticJson" JSONB;
CREATE INDEX IF NOT EXISTS "Call_providerCallId_idx" ON "Call"("providerCallId");
CREATE INDEX IF NOT EXISTS "Call_integrationId_idx" ON "Call"("integrationId");

CREATE TABLE IF NOT EXISTS "CallEvent" (
  "id" TEXT NOT NULL,
  "callId" TEXT NOT NULL,
  "phase" TEXT NOT NULL,
  "detail" TEXT,
  "sipStatus" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CallEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CallEvent_callId_createdAt_idx" ON "CallEvent"("callId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "CallEvent" ADD CONSTRAINT "CallEvent_callId_fkey"
    FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "CallerId" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "integrationId" TEXT,
  "e164" TEXT NOT NULL,
  "label" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CallerId_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CallerId_organizationId_e164_key" ON "CallerId"("organizationId", "e164");
CREATE INDEX IF NOT EXISTS "CallerId_organizationId_enabled_idx" ON "CallerId"("organizationId", "enabled");
CREATE INDEX IF NOT EXISTS "CallerId_integrationId_idx" ON "CallerId"("integrationId");
