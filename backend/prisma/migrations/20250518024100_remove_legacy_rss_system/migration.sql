/*
  Warnings:

  - You are about to drop the `rss_feeds` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "rss_feeds" DROP CONSTRAINT "rss_feeds_userId_fkey";

-- DropTable
DROP TABLE "rss_feeds";
