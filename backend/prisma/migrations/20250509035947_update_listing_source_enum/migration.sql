/*
  Warnings:

  - The values [facebook,craigslist] on the enum `ListingSource` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `amenities` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `city` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `contact_method` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `country` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `images` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `postal_code` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `rooms` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `state` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `street` on the `Listing` table. All the data in the column will be lost.
  - You are about to drop the column `url` on the `Listing` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[post_url]` on the table `Listing` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `location` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `post_time` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `post_url` to the `Listing` table without a default value. This is not possible if the table is not empty.
  - Added the required column `property_type` to the `Listing` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ListingSource_new" AS ENUM ('FACEBOOK', 'CRAIGSLIST');
ALTER TABLE "Listing" ALTER COLUMN "source" DROP DEFAULT;
ALTER TABLE "Listing" ALTER COLUMN "source" TYPE "ListingSource_new" USING ("source"::text::"ListingSource_new");
ALTER TABLE "Source" ALTER COLUMN "type" TYPE "ListingSource_new" USING ("type"::text::"ListingSource_new");
ALTER TYPE "ListingSource" RENAME TO "ListingSource_old";
ALTER TYPE "ListingSource_new" RENAME TO "ListingSource";
DROP TYPE "ListingSource_old";
ALTER TABLE "Listing" ALTER COLUMN "source" SET DEFAULT 'CRAIGSLIST';
COMMIT;

-- DropIndex
DROP INDEX "Listing_url_key";

-- AlterTable
ALTER TABLE "Listing" DROP COLUMN "amenities",
DROP COLUMN "city",
DROP COLUMN "contact_method",
DROP COLUMN "country",
DROP COLUMN "images",
DROP COLUMN "postal_code",
DROP COLUMN "rooms",
DROP COLUMN "state",
DROP COLUMN "street",
DROP COLUMN "url",
ADD COLUMN     "attachments" JSONB,
ADD COLUMN     "bedrooms" INTEGER,
ADD COLUMN     "contact_info" TEXT,
ADD COLUMN     "gender_preference" TEXT,
ADD COLUMN     "image_url" TEXT[],
ADD COLUMN     "location" TEXT NOT NULL,
ADD COLUMN     "parking" BOOLEAN,
ADD COLUMN     "post_time" TEXT NOT NULL,
ADD COLUMN     "post_url" TEXT NOT NULL,
ADD COLUMN     "price_negotiable" BOOLEAN,
ADD COLUMN     "property_type" TEXT NOT NULL,
ADD COLUMN     "security_deposit" TEXT,
ADD COLUMN     "user_name" TEXT,
ADD COLUMN     "utilities_included" BOOLEAN,
ALTER COLUMN "bathrooms" DROP NOT NULL,
ALTER COLUMN "description" DROP NOT NULL,
ALTER COLUMN "source" SET DEFAULT 'CRAIGSLIST',
ALTER COLUMN "title" DROP NOT NULL,
ALTER COLUMN "price" SET DATA TYPE TEXT,
ALTER COLUMN "available_from" SET DATA TYPE TEXT,
ALTER COLUMN "available_until" SET DATA TYPE TEXT;

-- DropEnum
DROP TYPE "ContactMethod";

-- CreateIndex
CREATE UNIQUE INDEX "Listing_post_url_key" ON "Listing"("post_url");
