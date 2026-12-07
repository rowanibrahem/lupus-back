/*
  Warnings:

  - You are about to drop the column `consultationFee` on the `DoctorProfile` table. All the data in the column will be lost.
  - You are about to drop the column `specialty` on the `DoctorProfile` table. All the data in the column will be lost.
  - You are about to drop the column `workingDays` on the `DoctorProfile` table. All the data in the column will be lost.
  - You are about to drop the column `workplace` on the `DoctorProfile` table. All the data in the column will be lost.
  - You are about to drop the column `yearsOfExperience` on the `DoctorProfile` table. All the data in the column will be lost.
  - You are about to drop the column `patientId` on the `FamilyProfile` table. All the data in the column will be lost.
  - You are about to drop the column `relationship` on the `FamilyProfile` table. All the data in the column will be lost.
  - You are about to drop the column `contactInfo` on the `OrganizationProfile` table. All the data in the column will be lost.
  - You are about to drop the column `bloodType` on the `PatientProfile` table. All the data in the column will be lost.
  - You are about to drop the column `dateOfBirth` on the `PatientProfile` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `PatientProfile` table. All the data in the column will be lost.
  - You are about to drop the column `contactPhone` on the `PharmacyProfile` table. All the data in the column will be lost.
  - You are about to drop the column `fullName` on the `User` table. All the data in the column will be lost.
  - Added the required column `specialization` to the `DoctorProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `kinship` to the `FamilyProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address` to the `OrganizationProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contactNumber` to the `OrganizationProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `fieldOfWork` to the `OrganizationProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contactNumber` to the `PharmacyProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `name` to the `User` table without a default value. This is not possible if the table is not empty.
  - Made the column `phone` on table `User` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "FamilyProfile" DROP CONSTRAINT "FamilyProfile_patientId_fkey";

-- DropIndex
DROP INDEX "FamilyProfile_patientId_idx";

-- AlterTable
ALTER TABLE "DoctorProfile" DROP COLUMN "consultationFee",
DROP COLUMN "specialty",
DROP COLUMN "workingDays",
DROP COLUMN "workplace",
DROP COLUMN "yearsOfExperience",
ADD COLUMN     "availability" TEXT,
ADD COLUMN     "birthDate" TIMESTAMP(3),
ADD COLUMN     "clinicPrice" INTEGER,
ADD COLUMN     "consultationType" TEXT,
ADD COLUMN     "experienceYears" TEXT,
ADD COLUMN     "fees" INTEGER,
ADD COLUMN     "offersFreeConsultation" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onlineChatPrice" INTEGER,
ADD COLUMN     "onlineVideoPrice" INTEGER,
ADD COLUMN     "specialization" TEXT NOT NULL,
ADD COLUMN     "weeklyFreeLimit" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "weeklyFreeUsed" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "workPlace" TEXT,
ALTER COLUMN "workingHours" DROP NOT NULL;

-- AlterTable
ALTER TABLE "FamilyProfile" DROP COLUMN "patientId",
DROP COLUMN "relationship",
ADD COLUMN     "age" INTEGER,
ADD COLUMN     "kinship" TEXT NOT NULL,
ADD COLUMN     "linkedPatientId" TEXT,
ADD COLUMN     "notifyMissedDose" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyUpcomingTest" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "OrganizationProfile" DROP COLUMN "contactInfo",
ADD COLUMN     "address" TEXT NOT NULL,
ADD COLUMN     "contactNumber" TEXT NOT NULL,
ADD COLUMN     "fieldOfWork" TEXT NOT NULL,
ADD COLUMN     "websiteOrFacebookLink" TEXT,
ALTER COLUMN "description" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PatientProfile" DROP COLUMN "bloodType",
DROP COLUMN "dateOfBirth",
DROP COLUMN "notes",
ADD COLUMN     "birthDate" TIMESTAMP(3),
ADD COLUMN     "drugAllergies" TEXT,
ADD COLUMN     "lupusType" TEXT,
ADD COLUMN     "otherDiseases" TEXT,
ADD COLUMN     "specialNeeds" TEXT,
ADD COLUMN     "symptoms" TEXT;

-- AlterTable
ALTER TABLE "PharmacyProfile" DROP COLUMN "contactPhone",
ADD COLUMN     "contactNumber" TEXT NOT NULL,
ADD COLUMN     "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
ALTER COLUMN "workingHours" DROP NOT NULL,
ALTER COLUMN "hasDelivery" SET DEFAULT true;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "fullName",
ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "name" TEXT NOT NULL,
ALTER COLUMN "phone" SET NOT NULL;

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE INDEX "FamilyProfile_linkedPatientId_idx" ON "FamilyProfile"("linkedPatientId");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyProfile" ADD CONSTRAINT "FamilyProfile_linkedPatientId_fkey" FOREIGN KEY ("linkedPatientId") REFERENCES "PatientProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
