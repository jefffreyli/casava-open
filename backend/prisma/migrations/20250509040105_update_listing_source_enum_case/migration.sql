/*
  Warnings:

  - The values [FACEBOOK,CRAIGSLIST] on the enum `ListingSource` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ListingSource_new" AS ENUM ('facebook', 'craigslist');
ALTER TABLE "Listing" ALTER COLUMN "source" DROP DEFAULT;
ALTER TABLE "Listing" ALTER COLUMN "source" TYPE "ListingSource_new" USING ("source"::text::"ListingSource_new");
ALTER TABLE "Source" ALTER COLUMN "type" TYPE "ListingSource_new" USING ("type"::text::"ListingSource_new");
ALTER TYPE "ListingSource" RENAME TO "ListingSource_old";
ALTER TYPE "ListingSource_new" RENAME TO "ListingSource";
DROP TYPE "ListingSource_old";
ALTER TABLE "Listing" ALTER COLUMN "source" SET DEFAULT 'craigslist';
COMMIT;

-- AlterTable
ALTER TABLE "Listing" ALTER COLUMN "source" SET DEFAULT 'craigslist';
