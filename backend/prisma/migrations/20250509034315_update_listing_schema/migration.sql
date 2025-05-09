/*
  Warnings:

  - You are about to drop the column `attachments` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `bedrooms` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `contact_info` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `gender_preference` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `image_url` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `location` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `parking` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `post_time` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `post_url` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `price_negotiable` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `property_type` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `security_deposit` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `user_name` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `utilities_included` on the `Listing` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[url]` on the table `Listing` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `city` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contact_method` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `country` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `postal_code` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `rooms` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `state` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `street` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `url` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `price` on the `Listing` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Made the column `bathrooms` on table `Listing` required. This step will fail if there are existing NULL values in that column.
  - Changed the type of `available_from` on the `Listing` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `available_until` on the `Listing` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Made the column `description` on table `Listing` required. This step will fail if there are existing NULL values in that column.
  - Made the column `title` on table `Listing` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "ContactMethod" AS ENUM ('PHONE', 'EMAIL', 'TEXT', 'WHATSAPP', 'MESSENGER', 'OTHER');

-- DropIndex
DROP INDEX "Listing_post_url_key";

-- AlterTable
ALTER TABLE "Listing" DROP COLUMN "attachments",
DROP COLUMN "bedrooms",
DROP COLUMN "contact_info",
DROP COLUMN "gender_preference",
DROP COLUMN "image_url",
DROP COLUMN "location",
DROP COLUMN "parking",
DROP COLUMN "post_time",
DROP COLUMN "post_url",
DROP COLUMN "price_negotiable",
DROP COLUMN "property_type",
DROP COLUMN "security_deposit",
DROP COLUMN "user_name",
DROP COLUMN "utilities_included",
ADD COLUMN     "amenities" TEXT[],
ADD COLUMN     "city" TEXT NOT NULL,
ADD COLUMN     "contact_method" "ContactMethod" NOT NULL,
ADD COLUMN     "country" TEXT NOT NULL,
ADD COLUMN     "images" TEXT[],
ADD COLUMN     "postal_code" INTEGER NOT NULL,
ADD COLUMN     "rooms" INTEGER NOT NULL,
ADD COLUMN     "state" TEXT NOT NULL,
ADD COLUMN     "street" TEXT NOT NULL,
ADD COLUMN     "url" TEXT NOT NULL,
DROP COLUMN "price",
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "bathrooms" SET NOT NULL,
DROP COLUMN "available_from",
ADD COLUMN     "available_from" TIMESTAMP(3) NOT NULL,
DROP COLUMN "available_until",
ADD COLUMN     "available_until" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "description" SET NOT NULL,
ALTER COLUMN "title" SET NOT NULL;

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "userType" TEXT,
    "hasOnbarded" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Listing_url_key" ON "Listing"("url");
