-- CreateEnum
CREATE TYPE "CareProductCategory" AS ENUM ('sunblock', 'supplements', 'skincare', 'protectionGear');

-- CreateEnum
CREATE TYPE "CareOrderStatus" AS ENUM ('pending', 'confirmed', 'shipping', 'delivered', 'cancelled');

-- CreateTable
CREATE TABLE "CareProduct" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "category" "CareProductCategory" NOT NULL,
    "subtitleAr" TEXT NOT NULL,
    "subtitleEn" TEXT NOT NULL,
    "whySafeAr" TEXT NOT NULL,
    "whySafeEn" TEXT NOT NULL,
    "highlightsAr" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "highlightsEn" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "originalPriceEgp" DOUBLE PRECISION NOT NULL,
    "partnerDiscountPercent" INTEGER NOT NULL DEFAULT 0,
    "promoCode" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.8,
    "reviewsCount" INTEGER NOT NULL DEFAULT 0,
    "inStock" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CareProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareBundle" (
    "id" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descAr" TEXT NOT NULL,
    "descEn" TEXT NOT NULL,
    "originalPriceEgp" DOUBLE PRECISION NOT NULL,
    "bundlePriceEgp" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CareBundle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareBundleItem" (
    "id" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,

    CONSTRAINT "CareBundleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareOrder" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "status" "CareOrderStatus" NOT NULL DEFAULT 'pending',
    "deliveryAddress" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "notes" TEXT,
    "promoCode" TEXT,
    "subtotalEgp" DOUBLE PRECISION NOT NULL,
    "savingsEgp" DOUBLE PRECISION NOT NULL,
    "deliveryFeeEgp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalEgp" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CareOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "productNameAr" TEXT NOT NULL,
    "productNameEn" TEXT NOT NULL,
    "unitOriginalPriceEgp" DOUBLE PRECISION NOT NULL,
    "unitDiscountedPriceEgp" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lineTotalEgp" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CareOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareProduct_category_isActive_inStock_idx" ON "CareProduct"("category", "isActive", "inStock");

-- CreateIndex
CREATE UNIQUE INDEX "CareBundleItem_bundleId_productId_key" ON "CareBundleItem"("bundleId", "productId");

-- CreateIndex
CREATE INDEX "CareOrder_patientId_createdAt_idx" ON "CareOrder"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "CareOrder_status_createdAt_idx" ON "CareOrder"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "CareBundleItem" ADD CONSTRAINT "CareBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "CareBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareBundleItem" ADD CONSTRAINT "CareBundleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CareProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareOrder" ADD CONSTRAINT "CareOrder_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareOrderItem" ADD CONSTRAINT "CareOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CareOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareOrderItem" ADD CONSTRAINT "CareOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CareProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

