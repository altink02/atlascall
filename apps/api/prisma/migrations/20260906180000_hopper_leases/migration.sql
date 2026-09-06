-- Durable hopper leases: reclaimable locks with expiry (survives agent crash).
ALTER TABLE "DialerHopperEntry" ADD COLUMN IF NOT EXISTS "leaseExpiresAt" TIMESTAMP(3);
ALTER TABLE "DialerHopperEntry" ADD COLUMN IF NOT EXISTS "leaseToken" TEXT;

CREATE INDEX IF NOT EXISTS "DialerHopperEntry_campaignId_leaseExpiresAt_idx"
  ON "DialerHopperEntry"("campaignId", "leaseExpiresAt");
