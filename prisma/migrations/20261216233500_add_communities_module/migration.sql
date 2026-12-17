-- CreateEnum
CREATE TYPE "DonationPaymentMethod" AS ENUM ('creditCard', 'vodafoneCash');

-- CreateEnum
CREATE TYPE "DonationItemCategory" AS ENUM ('medicine', 'medicalSupplies', 'other');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('available', 'delivered');

-- CreateEnum
CREATE TYPE "MedicalCaseType" AS ENUM ('medicine', 'bloodDonation');

-- CreateEnum
CREATE TYPE "CaseUrgency" AS ENUM ('urgent', 'normal');

-- AlterTable
ALTER TABLE "OrganizationProfile" ADD COLUMN     "availableServices" TEXT[] DEFAULT ARRAY['الدعم المادي', 'أدوية', 'دعم نفسي']::TEXT[];

-- CreateTable
CREATE TABLE "FinancialSupportCase" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetAmount" DOUBLE PRECISION NOT NULL,
    "collectedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialSupportCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonationReceipt" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "donorUserId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "method" "DonationPaymentMethod" NOT NULL,
    "donatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonationReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalNeedCase" (
    "id" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "organizationId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "caseType" "MedicalCaseType" NOT NULL,
    "urgency" "CaseUrgency" NOT NULL DEFAULT 'urgent',
    "phone" TEXT NOT NULL,
    "location" TEXT,
    "customQuickMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedicalNeedCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContributionItem" (
    "id" TEXT NOT NULL,
    "donorUserId" TEXT NOT NULL,
    "organizationId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "category" "DonationItemCategory" NOT NULL DEFAULT 'medicine',
    "status" "ContributionStatus" NOT NULL DEFAULT 'available',
    "itemName" TEXT,
    "quantity" TEXT,
    "expiryDate" TEXT,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContributionItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinancialSupportCase_organizationId_createdAt_idx" ON "FinancialSupportCase"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "DonationReceipt_organizationId_donatedAt_idx" ON "DonationReceipt"("organizationId", "donatedAt");

-- CreateIndex
CREATE INDEX "DonationReceipt_donorUserId_donatedAt_idx" ON "DonationReceipt"("donorUserId", "donatedAt");

-- CreateIndex
CREATE INDEX "MedicalNeedCase_caseType_urgency_createdAt_idx" ON "MedicalNeedCase"("caseType", "urgency", "createdAt");

-- CreateIndex
CREATE INDEX "MedicalNeedCase_organizationId_createdAt_idx" ON "MedicalNeedCase"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "ContributionItem_category_status_createdAt_idx" ON "ContributionItem"("category", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "FinancialSupportCase" ADD CONSTRAINT "FinancialSupportCase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "OrganizationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationReceipt" ADD CONSTRAINT "DonationReceipt_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "FinancialSupportCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationReceipt" ADD CONSTRAINT "DonationReceipt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "OrganizationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationReceipt" ADD CONSTRAINT "DonationReceipt_donorUserId_fkey" FOREIGN KEY ("donorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalNeedCase" ADD CONSTRAINT "MedicalNeedCase_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalNeedCase" ADD CONSTRAINT "MedicalNeedCase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "OrganizationProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionItem" ADD CONSTRAINT "ContributionItem_donorUserId_fkey" FOREIGN KEY ("donorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionItem" ADD CONSTRAINT "ContributionItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "OrganizationProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

