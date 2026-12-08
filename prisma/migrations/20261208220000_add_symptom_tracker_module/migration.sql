-- CreateEnum
CREATE TYPE "SymptomType" AS ENUM ('skinRash', 'fever', 'headache', 'shortnessOfBreath', 'fatigue', 'jointPain', 'swelling', 'raynauds', 'generalMalaise', 'moodAnxiety', 'mouthUlcers', 'hairLoss', 'sunSensitivity', 'chestPain');

-- CreateEnum
CREATE TYPE "SymptomTrigger" AS ENUM ('sunExposure', 'stress', 'poorSleep', 'physicalExertion', 'weatherChange', 'missedMedication');

-- CreateEnum
CREATE TYPE "SymptomMedicationAdherence" AS ENUM ('yes', 'partial', 'no');

-- CreateTable
CREATE TABLE "SymptomLog" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "severity" INTEGER NOT NULL,
    "symptoms" "SymptomType"[] DEFAULT ARRAY[]::"SymptomType"[],
    "customSymptoms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "triggers" "SymptomTrigger"[] DEFAULT ARRAY[]::"SymptomTrigger"[],
    "medicationAdherence" "SymptomMedicationAdherence" NOT NULL DEFAULT 'yes',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SymptomLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SymptomLog_patientId_dateTime_idx" ON "SymptomLog"("patientId", "dateTime");

-- AddForeignKey
ALTER TABLE "SymptomLog" ADD CONSTRAINT "SymptomLog_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
