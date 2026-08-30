-- Phases 1-10 foundation: callbacks org scope, campaigns agents, notifications, support, script copies, dialer

-- Callback: add organizationId and related fields
ALTER TABLE "Callback" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "Callback" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "Callback" ADD COLUMN IF NOT EXISTS "callId" TEXT;
ALTER TABLE "Callback" ADD COLUMN IF NOT EXISTS "campaignId" TEXT;

-- Backfill organizationId from Lead
UPDATE "Callback" c
SET "organizationId" = l."organizationId"
FROM "Lead" l
WHERE c."leadId" = l."id" AND c."organizationId" IS NULL;

ALTER TABLE "Callback" ALTER COLUMN "organizationId" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "Callback_organizationId_agentId_status_idx" ON "Callback"("organizationId", "agentId", "status");
CREATE INDEX IF NOT EXISTS "Callback_organizationId_scheduledAt_idx" ON "Callback"("organizationId", "scheduledAt");

-- Enums
CREATE TYPE "NotificationType" AS ENUM ('callback_due', 'callback_missed', 'import_complete', 'import_failed', 'support_reply', 'campaign_state', 'system');
CREATE TYPE "SupportTicketStatus" AS ENUM ('open', 'answered', 'closed');
CREATE TYPE "LeadImportStatus" AS ENUM ('pending', 'processing', 'completed', 'failed');
CREATE TYPE "AgentPresenceStatus" AS ENUM ('offline', 'ready', 'on_call', 'paused', 'wrap_up');

-- CampaignAgent
CREATE TABLE IF NOT EXISTS "CampaignAgent" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CampaignAgent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CampaignAgent_campaignId_agentId_key" ON "CampaignAgent"("campaignId", "agentId");
CREATE INDEX IF NOT EXISTS "CampaignAgent_agentId_idx" ON "CampaignAgent"("agentId");
ALTER TABLE "CampaignAgent" ADD CONSTRAINT "CampaignAgent_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ScriptAgentCopy
CREATE TABLE IF NOT EXISTS "ScriptAgentCopy" (
    "id" TEXT NOT NULL,
    "scriptId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "campaignId" TEXT,
    "bodyText" TEXT,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ScriptAgentCopy_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ScriptAgentCopy_scriptId_agentId_campaignId_key" ON "ScriptAgentCopy"("scriptId", "agentId", "campaignId");
CREATE INDEX IF NOT EXISTS "ScriptAgentCopy_agentId_organizationId_idx" ON "ScriptAgentCopy"("agentId", "organizationId");
ALTER TABLE "ScriptAgentCopy" ADD CONSTRAINT "ScriptAgentCopy_scriptId_fkey" FOREIGN KEY ("scriptId") REFERENCES "Script"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Notification
CREATE TABLE IF NOT EXISTS "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "type" "NotificationType" NOT NULL DEFAULT 'system',
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Notification_userId_read_createdAt_idx" ON "Notification"("userId", "read", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_organizationId_createdAt_idx" ON "Notification"("organizationId", "createdAt");

-- Support
CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "subject" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactUserId" TEXT,
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'open',
    "unreadByAdmin" INTEGER NOT NULL DEFAULT 0,
    "unreadByClient" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SupportTicket_organizationId_updatedAt_idx" ON "SupportTicket"("organizationId", "updatedAt");
CREATE INDEX IF NOT EXISTS "SupportTicket_contactEmail_idx" ON "SupportTicket"("contactEmail");

CREATE TABLE IF NOT EXISTS "SupportMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "senderRole" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SupportMessage_ticketId_createdAt_idx" ON "SupportMessage"("ticketId", "createdAt");
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- LeadImportJob
CREATE TABLE IF NOT EXISTS "LeadImportJob" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "LeadImportStatus" NOT NULL DEFAULT 'pending',
    "fileName" TEXT,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "imported" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "errors" INTEGER NOT NULL DEFAULT 0,
    "errorDetails" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "LeadImportJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "LeadImportJob_organizationId_createdAt_idx" ON "LeadImportJob"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "LeadImportJob_userId_idx" ON "LeadImportJob"("userId");

-- AgentPresence
CREATE TABLE IF NOT EXISTS "AgentPresence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "status" "AgentPresenceStatus" NOT NULL DEFAULT 'offline',
    "pauseReason" TEXT,
    "currentCallId" TEXT,
    "campaignId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AgentPresence_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AgentPresence_userId_key" ON "AgentPresence"("userId");
CREATE INDEX IF NOT EXISTS "AgentPresence_organizationId_status_idx" ON "AgentPresence"("organizationId", "status");

-- LeadNote
CREATE TABLE IF NOT EXISTS "LeadNote" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeadNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "LeadNote_leadId_createdAt_idx" ON "LeadNote"("leadId", "createdAt");

-- DialerHopperEntry
CREATE TABLE IF NOT EXISTS "DialerHopperEntry" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "lockedByAgent" TEXT,
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DialerHopperEntry_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DialerHopperEntry_campaignId_leadId_key" ON "DialerHopperEntry"("campaignId", "leadId");
CREATE INDEX IF NOT EXISTS "DialerHopperEntry_campaignId_priority_idx" ON "DialerHopperEntry"("campaignId", "priority");
CREATE INDEX IF NOT EXISTS "DialerHopperEntry_organizationId_idx" ON "DialerHopperEntry"("organizationId");
