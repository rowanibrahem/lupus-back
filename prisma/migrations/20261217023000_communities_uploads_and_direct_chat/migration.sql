-- AlterEnum
ALTER TYPE "ChatThreadType" ADD VALUE 'DONATION_DIRECT';

-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "attachmentKey" TEXT,
ADD COLUMN     "attachmentName" TEXT,
ADD COLUMN     "attachmentUrl" TEXT,
ADD COLUMN     "contextId" TEXT,
ADD COLUMN     "contextType" TEXT,
ADD COLUMN     "imageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "ContributionItem" ADD COLUMN     "attachmentKey" TEXT,
ADD COLUMN     "attachmentName" TEXT,
ADD COLUMN     "attachmentUrl" TEXT,
ADD COLUMN     "imageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "FinancialSupportCase" ADD COLUMN     "imageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "MedicalNeedCase" ADD COLUMN     "imageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT;
