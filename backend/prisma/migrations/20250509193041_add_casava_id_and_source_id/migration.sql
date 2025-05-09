/*
  Warnings:

  - You are about to drop the column `attachments` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `available_from` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `available_until` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `bedrooms` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `contact_info` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `external_id` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `image_url` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `location` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `price_negotiable` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `property_type` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `safety_score` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `security_deposit` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `user_name` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `utilities_included` on the `Listing` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[casava_id]` on the table `Listing` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `address_city` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address_country` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address_postalCode` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address_state` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `address_street` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `availableFrom` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `availableTo` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `casava_id` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contactMethod` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `rooms` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `source_id` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Made the column `bathrooms` on table `Listing` required. This step will fail if there are existing NULL values in that column.
  - Made the column `description` on table `Listing` required. This step will fail if there are existing NULL values in that column.
  - Made the column `title` on table `Listing` required. This step will fail if there are existing NULL values in that column.
  - Changed the type of `price` on the `Listing` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "ContactMethod" AS ENUM ('PHONE', 'EMAIL', 'TEXT', 'WHATSAPP', 'MESSENGER', 'OTHER');

-- AlterTable
ALTER TABLE "Listing" DROP COLUMN "attachments",
DROP COLUMN "available_from",
DROP COLUMN "available_until",
DROP COLUMN "bedrooms",
DROP COLUMN "contact_info",
DROP COLUMN "external_id",
DROP COLUMN "image_url",
DROP COLUMN "location",
DROP COLUMN "price_negotiable",
DROP COLUMN "property_type",
DROP COLUMN "safety_score",
DROP COLUMN "security_deposit",
DROP COLUMN "user_name",
DROP COLUMN "utilities_included",
ADD COLUMN     "address_city" TEXT NOT NULL,
ADD COLUMN     "address_country" TEXT NOT NULL,
ADD COLUMN     "address_postalCode" INTEGER NOT NULL,
ADD COLUMN     "address_state" TEXT NOT NULL,
ADD COLUMN     "address_street" TEXT NOT NULL,
ADD COLUMN     "amenities" TEXT[],
ADD COLUMN     "availableFrom" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "availableTo" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "casava_id" TEXT NOT NULL,
ADD COLUMN     "contactMethod" "ContactMethod" NOT NULL,
ADD COLUMN     "images" TEXT[],
ADD COLUMN     "rooms" INTEGER NOT NULL,
ADD COLUMN     "source_id" TEXT NOT NULL,
ALTER COLUMN "bathrooms" SET NOT NULL,
ALTER COLUMN "description" SET NOT NULL,
ALTER COLUMN "source" DROP DEFAULT,
ALTER COLUMN "intent" DROP DEFAULT,
ALTER COLUMN "title" SET NOT NULL,
DROP COLUMN "price",
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Listing_casava_id_key" ON "Listing"("casava_id");
