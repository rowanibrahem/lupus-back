-- CreateEnum
CREATE TYPE "MedicationFrequency" AS ENUM ('daily', 'everyOtherDay', 'weekly', 'asNeeded');

-- CreateTable
CREATE TABLE "Medication" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "prescribedByDoctorId" TEXT,
    "name" TEXT NOT NULL,
    "scientificName" TEXT,
    "reminderBeforeMinutes" INTEGER NOT NULL DEFAULT 15,
    "repeatReminderEveryMinutes" INTEGER NOT NULL DEFAULT 15,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicationPhase" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "dosage" TEXT NOT NULL,
    "quantityCount" DOUBLE PRECISION NOT NULL,
    "quantityUnit" TEXT NOT NULL DEFAULT 'قرص',
    "frequency" "MedicationFrequency" NOT NULL DEFAULT 'daily',
    "doseTimes" JSONB NOT NULL,
    "mealTiming" TEXT NOT NULL DEFAULT 'قبل الفطار',

    CONSTRAINT "MedicationPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseLog" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "timeIndex" INTEGER NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoseLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Medication_patientId_idx" ON "Medication"("patientId");

-- CreateIndex
CREATE INDEX "Medication_prescribedByDoctorId_idx" ON "Medication"("prescribedByDoctorId");

-- CreateIndex
CREATE INDEX "MedicationPhase_medicationId_idx" ON "MedicationPhase"("medicationId");

-- CreateIndex
CREATE INDEX "DoseLog_patientId_date_idx" ON "DoseLog"("patientId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DoseLog_medicationId_date_timeIndex_key" ON "DoseLog"("medicationId", "date", "timeIndex");

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_prescribedByDoctorId_fkey" FOREIGN KEY ("prescribedByDoctorId") REFERENCES "DoctorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicationPhase" ADD CONSTRAINT "MedicationPhase_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseLog" ADD CONSTRAINT "DoseLog_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
