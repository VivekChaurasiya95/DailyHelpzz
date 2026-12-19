-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EventType" ADD VALUE 'SMS_SENT';
ALTER TYPE "EventType" ADD VALUE 'SMS_CONFIRMED';
ALTER TYPE "EventType" ADD VALUE 'CALL_INITIATED';

-- AlterTable
ALTER TABLE "CoordinationTask" ADD COLUMN     "callInitiatedAt" TIMESTAMP(3),
ADD COLUMN     "smsConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "smsSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "serviceTag" TEXT NOT NULL DEFAULT 'General Service';
