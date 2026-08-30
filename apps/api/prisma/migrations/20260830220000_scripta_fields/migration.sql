-- Scripta: admin-editable call scripts with notes and attachments
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'General';
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "bodyText" TEXT;
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "attachments" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Script" ADD COLUMN IF NOT EXISTS "versionNum" INTEGER NOT NULL DEFAULT 1;
