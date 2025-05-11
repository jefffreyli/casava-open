/*
  Warnings:

  - Added the required column `feed_link` to the `Listing` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "feed_link" TEXT NOT NULL;
