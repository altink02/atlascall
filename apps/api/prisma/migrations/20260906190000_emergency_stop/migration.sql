-- Tenant emergency stop: freeze new outbound dialing without killing active calls.
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "outboundEmergencyStop" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "outboundEmergencyStopAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "outboundEmergencyStopBy" TEXT;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "outboundEmergencyStopReason" TEXT;
