-- P2: team delegated agent quotas
ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "maxAgents" INTEGER;
