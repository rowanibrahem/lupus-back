-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'ADMIN';

-- CreateEnum
CREATE TYPE "LabSampleMethod" AS ENUM ('branch', 'homeSample');

-- CreateEnum
CREATE TYPE "LabBookingStatus" AS ENUM ('pending', 'confirmed', 'sampleCollected', 'completed', 'cancelled');

-- CreateTable
CREATE TABLE "Lab" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "cityAr" TEXT NOT NULL,
    "cityEn" TEXT NOT NULL,
    "addressAr" TEXT NOT NULL,
    "addressEn" TEXT NOT NULL,
    "workingHoursAr" TEXT NOT NULL,
    "workingHoursEn" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "isOpenNow" BOOLEAN NOT NULL DEFAULT true,
    "hasHomeSample" BOOLEAN NOT NULL DEFAULT false,
    "homeSampleFeeEgp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isPartner" BOOLEAN NOT NULL DEFAULT true,
    "discountPercent" INTEGER NOT NULL DEFAULT 0,
    "promoCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabTestOffer" (
    "id" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" TEXT DEFAULT 'general',
    "originalPriceEgp" DOUBLE PRECISION NOT NULL,
    "resultEtaAr" TEXT NOT NULL,
    "resultEtaEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabTestOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabBooking" (
    "id" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "testId" TEXT,
    "patientId" TEXT NOT NULL,
    "testNameAr" TEXT NOT NULL,
    "testNameEn" TEXT NOT NULL,
    "sampleMethod" "LabSampleMethod" NOT NULL,
    "bookingDate" DATE NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "originalPriceEgp" DOUBLE PRECISION NOT NULL,
    "appliedDiscountPercent" INTEGER NOT NULL DEFAULT 0,
    "homeSampleFeeEgp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "finalPriceEgp" DOUBLE PRECISION NOT NULL,
    "promoCode" TEXT,
    "address" TEXT,
    "status" "LabBookingStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LabBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabReview" (
    "id" TEXT NOT NULL,
    "labId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabReviewHelpful" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabReviewHelpful_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lab_cityAr_isPartner_idx" ON "Lab"("cityAr", "isPartner");

-- CreateIndex
CREATE INDEX "LabTestOffer_labId_code_idx" ON "LabTestOffer"("labId", "code");

-- CreateIndex
CREATE INDEX "LabBooking_patientId_createdAt_idx" ON "LabBooking"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "LabBooking_labId_bookingDate_idx" ON "LabBooking"("labId", "bookingDate");

-- CreateIndex
CREATE INDEX "LabReview_labId_createdAt_idx" ON "LabReview"("labId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LabReviewHelpful_reviewId_userId_key" ON "LabReviewHelpful"("reviewId", "userId");

-- AddForeignKey
ALTER TABLE "LabTestOffer" ADD CONSTRAINT "LabTestOffer_labId_fkey" FOREIGN KEY ("labId") REFERENCES "Lab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabBooking" ADD CONSTRAINT "LabBooking_labId_fkey" FOREIGN KEY ("labId") REFERENCES "Lab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabBooking" ADD CONSTRAINT "LabBooking_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LabTestOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabBooking" ADD CONSTRAINT "LabBooking_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabReview" ADD CONSTRAINT "LabReview_labId_fkey" FOREIGN KEY ("labId") REFERENCES "Lab"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabReview" ADD CONSTRAINT "LabReview_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabReviewHelpful" ADD CONSTRAINT "LabReviewHelpful_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "LabReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabReviewHelpful" ADD CONSTRAINT "LabReviewHelpful_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
