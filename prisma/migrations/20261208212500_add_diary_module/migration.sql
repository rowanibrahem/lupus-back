-- CreateEnum
CREATE TYPE "DiaryMood" AS ENUM ('great', 'good', 'okay', 'sad', 'bad');

-- CreateEnum
CREATE TYPE "DiaryTag" AS ENUM ('sleep', 'medication', 'pain', 'fatigue', 'family', 'work', 'exercise', 'food', 'gratitude');

-- CreateTable
CREATE TABLE "DiaryEntry" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "mood" "DiaryMood" NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "tags" "DiaryTag"[] DEFAULT ARRAY[]::"DiaryTag"[],
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiaryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiaryEntry_patientId_dateTime_idx" ON "DiaryEntry"("patientId", "dateTime");

-- AddForeignKey
ALTER TABLE "DiaryEntry" ADD CONSTRAINT "DiaryEntry_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
