/*
  Warnings:

  - Changed the type of `type` on the `sources` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterEnum
ALTER TYPE "ListingSource" ADD VALUE 'rednote';

-- AlterTable
ALTER TABLE "sources" ADD COLUMN     "config" JSONB,
DROP COLUMN "type",
ADD COLUMN     "type" TEXT NOT NULL;
