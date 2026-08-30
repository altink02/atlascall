-- Registration approval workflow for tenant signups
CREATE TYPE "RegistrationStatus" AS ENUM ('pending', 'approved', 'rejected');

ALTER TABLE "User" ADD COLUMN "registrationStatus" "RegistrationStatus" NOT NULL DEFAULT 'approved';
ALTER TABLE "User" ADD COLUMN "approvedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "approvedById" TEXT;
ALTER TABLE "User" ADD COLUMN "rejectionReason" TEXT;
