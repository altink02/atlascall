-- P2: reseller hierarchy
DO $$ BEGIN
  CREATE TYPE "OrgKind" AS ENUM ('customer', 'reseller');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "orgKind" "OrgKind" NOT NULL DEFAULT 'customer';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "parentOrganizationId" TEXT;

CREATE INDEX IF NOT EXISTS "Organization_parentOrganizationId_idx"
  ON "Organization"("parentOrganizationId");
CREATE INDEX IF NOT EXISTS "Organization_orgKind_idx"
  ON "Organization"("orgKind");

ALTER TABLE "Organization"
  DROP CONSTRAINT IF EXISTS "Organization_parentOrganizationId_fkey";
ALTER TABLE "Organization"
  ADD CONSTRAINT "Organization_parentOrganizationId_fkey"
  FOREIGN KEY ("parentOrganizationId") REFERENCES "Organization"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
