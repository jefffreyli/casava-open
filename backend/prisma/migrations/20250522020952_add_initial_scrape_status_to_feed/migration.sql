-- CreateEnum
CREATE TYPE "ScrapeStatus" AS ENUM ('IDLE', 'RUNNING', 'SUCCESS', 'FAILED', 'DISABLED');

-- CreateEnum
CREATE TYPE "InitialScrapeStatus" AS ENUM ('NONE', 'PENDING', 'FETCHING_LISTINGS', 'PROCESSING_LISTINGS', 'SAVING_LISTINGS', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "feeds" ADD COLUMN     "cronEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cronSchedule" TEXT,
ADD COLUMN     "initialScrapeEndedAt" TIMESTAMP(3),
ADD COLUMN     "initialScrapeMessage" TEXT,
ADD COLUMN     "initialScrapeProgress" INTEGER,
ADD COLUMN     "initialScrapeStartedAt" TIMESTAMP(3),
ADD COLUMN     "initialScrapeStatus" "InitialScrapeStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "lastScrapeError" TEXT,
ADD COLUMN     "lastScrapedAt" TIMESTAMP(3),
ADD COLUMN     "nextScrapeAt" TIMESTAMP(3),
ADD COLUMN     "scrapeStatus" "ScrapeStatus" NOT NULL DEFAULT 'IDLE';

-- CreateIndex
CREATE INDEX "feeds_cronEnabled_nextScrapeAt_idx" ON "feeds"("cronEnabled", "nextScrapeAt");
