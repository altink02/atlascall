-- Per-user SIP trunk + Caller ID assignment (org-scoped defaults for free dial).
CREATE TABLE "UserTelephonyAssignment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "integrationId" TEXT,
    "callerIdId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserTelephonyAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserTelephonyAssignment_userId_key" ON "UserTelephonyAssignment"("userId");
CREATE INDEX "UserTelephonyAssignment_organizationId_idx" ON "UserTelephonyAssignment"("organizationId");

ALTER TABLE "UserTelephonyAssignment" ADD CONSTRAINT "UserTelephonyAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
