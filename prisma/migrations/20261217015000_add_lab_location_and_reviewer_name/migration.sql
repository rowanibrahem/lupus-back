-- AlterTable
ALTER TABLE "Lab" ADD COLUMN "latitude" DOUBLE PRECISION,
ADD COLUMN "longitude" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "LabReview" ADD COLUMN "reviewerName" TEXT;
