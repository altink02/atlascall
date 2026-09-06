-- Per-tenant recording retention + password reset tokens
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "recordingRetentionDays" INTEGER NOT NULL DEFAULT 90;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetTokenHash" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetExpiresAt" TIMESTAMP(3);
