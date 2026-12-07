-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "LupusType" AS ENUM ('SLE', 'CUTANEOUS', 'DRUG_INDUCED', 'NEONATAL');

-- CreateEnum
CREATE TYPE "CountryCode" AS ENUM ('EG', 'SA', 'AE', 'QA', 'KW', 'BH', 'OM', 'JO', 'PS', 'IQ', 'SY', 'LB', 'LY', 'TN', 'DZ', 'MA', 'SD', 'YE');

-- AlterTable
ALTER TABLE "PatientProfile" DROP COLUMN "gender",
ADD COLUMN     "gender" "Gender",
DROP COLUMN "lupusType",
ADD COLUMN     "lupusType" "LupusType";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "avatar",
DROP COLUMN "country",
ADD COLUMN     "country" "CountryCode";
