-- CreateTable
CREATE TABLE "FamilyEncouragementMessage" (
    "id" TEXT NOT NULL,
    "familyProfileId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamilyEncouragementMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FamilyEncouragementMessage_patientId_sentAt_idx" ON "FamilyEncouragementMessage"("patientId", "sentAt");

-- CreateIndex
CREATE INDEX "FamilyEncouragementMessage_familyProfileId_sentAt_idx" ON "FamilyEncouragementMessage"("familyProfileId", "sentAt");

-- AddForeignKey
ALTER TABLE "FamilyEncouragementMessage" ADD CONSTRAINT "FamilyEncouragementMessage_familyProfileId_fkey" FOREIGN KEY ("familyProfileId") REFERENCES "FamilyProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyEncouragementMessage" ADD CONSTRAINT "FamilyEncouragementMessage_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
