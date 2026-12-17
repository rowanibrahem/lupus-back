-- AlterTable
ALTER TABLE "ChatMessage" ADD COLUMN     "attachedMedicineId" TEXT;

-- AlterTable
ALTER TABLE "PharmacyMedicine" ADD COLUMN     "nameEn" TEXT;

-- AlterTable
ALTER TABLE "PharmacyProfile" ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_attachedMedicineId_fkey" FOREIGN KEY ("attachedMedicineId") REFERENCES "PharmacyMedicine"("id") ON DELETE SET NULL ON UPDATE CASCADE;
