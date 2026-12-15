-- CreateEnum
CREATE TYPE "ConsultationMode" AS ENUM ('clinic', 'onlineVideo', 'onlineChat', 'freeConsultation');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('pending', 'confirmed', 'completed', 'rejected', 'cancelled');

-- AlterTable
ALTER TABLE "DoctorProfile" ADD COLUMN     "availableSlots" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "isAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isVerifiedLupusSpecialist" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "supportsOnline" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "waitingTime" TEXT DEFAULT '20 دقيقة',
ADD COLUMN     "workDays" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "DoctorBooking" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "mode" "ConsultationMode" NOT NULL,
    "appointmentDate" DATE NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "priceEgp" INTEGER NOT NULL,
    "patientNote" TEXT,
    "status" "BookingStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoctorReview" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoctorReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoctorReviewHelpful" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoctorReviewHelpful_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoctorInquiry" (
    "id" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "doctorReply" TEXT,
    "suggestedBooking" BOOLEAN NOT NULL DEFAULT false,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoctorInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DoctorBooking_doctorId_appointmentDate_idx" ON "DoctorBooking"("doctorId", "appointmentDate");

-- CreateIndex
CREATE INDEX "DoctorBooking_patientId_appointmentDate_idx" ON "DoctorBooking"("patientId", "appointmentDate");

-- CreateIndex
CREATE INDEX "DoctorReview_doctorId_createdAt_idx" ON "DoctorReview"("doctorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DoctorReviewHelpful_reviewId_userId_key" ON "DoctorReviewHelpful"("reviewId", "userId");

-- CreateIndex
CREATE INDEX "DoctorInquiry_doctorId_createdAt_idx" ON "DoctorInquiry"("doctorId", "createdAt");

-- CreateIndex
CREATE INDEX "DoctorInquiry_patientId_createdAt_idx" ON "DoctorInquiry"("patientId", "createdAt");

-- AddForeignKey
ALTER TABLE "DoctorBooking" ADD CONSTRAINT "DoctorBooking_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorBooking" ADD CONSTRAINT "DoctorBooking_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorReview" ADD CONSTRAINT "DoctorReview_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorReview" ADD CONSTRAINT "DoctorReview_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorReviewHelpful" ADD CONSTRAINT "DoctorReviewHelpful_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "DoctorReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorReviewHelpful" ADD CONSTRAINT "DoctorReviewHelpful_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorInquiry" ADD CONSTRAINT "DoctorInquiry_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorInquiry" ADD CONSTRAINT "DoctorInquiry_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
