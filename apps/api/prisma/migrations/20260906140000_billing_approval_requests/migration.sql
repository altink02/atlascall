-- Manual billing approval queue (no auto wallet credit / plan activate on Stripe pay)
CREATE TYPE "BillingApprovalKind" AS ENUM ('wallet_topup', 'plan_change');
CREATE TYPE "BillingApprovalStatus" AS ENUM ('pending', 'awaiting_approval', 'approved', 'rejected', 'cancelled');

CREATE TABLE "BillingApprovalRequest" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" "BillingApprovalKind" NOT NULL,
    "status" "BillingApprovalStatus" NOT NULL DEFAULT 'pending',
    "amountCents" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "planCode" "PlanCode",
    "requestedById" TEXT,
    "note" TEXT,
    "stripeSessionId" TEXT,
    "paymentRef" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "walletTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingApprovalRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BillingApprovalRequest_stripeSessionId_key" ON "BillingApprovalRequest"("stripeSessionId");
CREATE INDEX "BillingApprovalRequest_organizationId_status_idx" ON "BillingApprovalRequest"("organizationId", "status");
CREATE INDEX "BillingApprovalRequest_status_createdAt_idx" ON "BillingApprovalRequest"("status", "createdAt");
CREATE INDEX "BillingApprovalRequest_kind_status_idx" ON "BillingApprovalRequest"("kind", "status");

ALTER TABLE "BillingApprovalRequest" ADD CONSTRAINT "BillingApprovalRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
