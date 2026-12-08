-- CreateEnum
CREATE TYPE "MedicalTestType" AS ENUM ('oldTest', 'scheduledTest');

-- CreateTable
CREATE TABLE "MedicalTest" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "type" "MedicalTestType" NOT NULL,
    "testName" TEXT NOT NULL,
    "doctorName" TEXT,
    "date" DATE NOT NULL,
    "time" JSONB,
    "recurrence" TEXT,
    "location" TEXT,
    "reminderBefore" TEXT,
    "notes" TEXT,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicalTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalTestFile" (
    "id" TEXT NOT NULL,
    "medicalTestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedicalTestFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MedicalTest_patientId_idx" ON "MedicalTest"("patientId");

-- CreateIndex
CREATE INDEX "MedicalTest_patientId_type_idx" ON "MedicalTest"("patientId", "type");

-- CreateIndex
CREATE INDEX "MedicalTestFile_medicalTestId_idx" ON "MedicalTestFile"("medicalTestId");

-- AddForeignKey
ALTER TABLE "MedicalTest" ADD CONSTRAINT "MedicalTest_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalTestFile" ADD CONSTRAINT "MedicalTestFile_medicalTestId_fkey" FOREIGN KEY ("medicalTestId") REFERENCES "MedicalTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
