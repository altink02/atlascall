-- P2: notification preferences + background job queue
CREATE TABLE IF NOT EXISTS "NotificationPreference" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "callbacks" BOOLEAN NOT NULL DEFAULT true,
  "campaignAlerts" BOOLEAN NOT NULL DEFAULT true,
  "supportReplies" BOOLEAN NOT NULL DEFAULT true,
  "billingAlerts" BOOLEAN NOT NULL DEFAULT true,
  "quotaAlerts" BOOLEAN NOT NULL DEFAULT true,
  "importAlerts" BOOLEAN NOT NULL DEFAULT true,
  "systemAlerts" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

DO $$ BEGIN
  CREATE TYPE "BackgroundJobStatus" AS ENUM ('pending', 'processing', 'completed', 'failed', 'dead');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "BackgroundJob" (
  "id" TEXT NOT NULL,
  "queue" TEXT NOT NULL,
  "jobType" TEXT NOT NULL,
  "payloadJson" JSONB NOT NULL,
  "status" "BackgroundJobStatus" NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "runAfter" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMP(3),
  "lockedBy" TEXT,
  "lastError" TEXT,
  "idempotencyKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "BackgroundJob_idempotencyKey_key" ON "BackgroundJob"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "BackgroundJob_status_runAfter_queue_idx"
  ON "BackgroundJob"("status", "runAfter", "queue");
CREATE INDEX IF NOT EXISTS "BackgroundJob_queue_jobType_status_idx"
  ON "BackgroundJob"("queue", "jobType", "status");
