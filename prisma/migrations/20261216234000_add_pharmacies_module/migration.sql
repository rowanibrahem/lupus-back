-- CreateEnum
CREATE TYPE "MedicineAvailability" AS ENUM ('inStock', 'lowStock', 'outOfStock');

-- CreateEnum
CREATE TYPE "PharmacyMedicineCategory" AS ENUM ('lupusCore', 'immunosuppressant', 'supplements', 'painRelief', 'general');

-- CreateEnum
CREATE TYPE "ReservationFulfillment" AS ENUM ('pickup', 'delivery');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('pending', 'confirmed', 'preparing', 'ready', 'cancelled');

-- AlterTable
ALTER TABLE "PharmacyProfile" ADD COLUMN     "area" TEXT,
ADD COLUMN     "deliveryEta" TEXT DEFAULT '30 - 45 دقيقة',
ADD COLUMN     "is24Hours" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isLupusPartner" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isOpenNow" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lupusDiscountPercent" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pharmacistName" TEXT,
ADD COLUMN     "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.8,
ADD COLUMN     "reviewsCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PharmacyMedicine" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scientificName" TEXT NOT NULL,
    "strength" TEXT NOT NULL,
    "priceEgp" DOUBLE PRECISION NOT NULL,
    "availability" "MedicineAvailability" NOT NULL DEFAULT 'inStock',
    "category" "PharmacyMedicineCategory" NOT NULL DEFAULT 'general',
    "requiresPrescription" BOOLEAN NOT NULL DEFAULT false,
    "alternative" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PharmacyMedicine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PharmacyReservation" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "medicineId" TEXT,
    "medicineName" TEXT NOT NULL,
    "strength" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPriceEgp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deliveryFeeEgp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fulfillment" "ReservationFulfillment" NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'pending',
    "deliveryAddress" TEXT,
    "notes" TEXT,
    "prescriptionFileUrl" TEXT,
    "prescriptionFileName" TEXT,
    "prescriptionStorageKey" TEXT,
    "pharmacistReply" TEXT,
    "suggestedAlternative" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PharmacyReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PharmacyMedicine_pharmacyId_category_availability_idx" ON "PharmacyMedicine"("pharmacyId", "category", "availability");

-- CreateIndex
CREATE INDEX "PharmacyReservation_pharmacyId_status_createdAt_idx" ON "PharmacyReservation"("pharmacyId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PharmacyReservation_patientId_createdAt_idx" ON "PharmacyReservation"("patientId", "createdAt");

-- AddForeignKey
ALTER TABLE "PharmacyMedicine" ADD CONSTRAINT "PharmacyMedicine_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "PharmacyProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacyReservation" ADD CONSTRAINT "PharmacyReservation_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "PharmacyProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacyReservation" ADD CONSTRAINT "PharmacyReservation_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacyReservation" ADD CONSTRAINT "PharmacyReservation_medicineId_fkey" FOREIGN KEY ("medicineId") REFERENCES "PharmacyMedicine"("id") ON DELETE SET NULL ON UPDATE CASCADE;
