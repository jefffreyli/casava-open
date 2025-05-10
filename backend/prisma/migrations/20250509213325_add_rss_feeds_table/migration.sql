-- CreateTable
CREATE TABLE "RssFeed" (
    "id" TEXT NOT NULL,
    "feedId" TEXT NOT NULL,
    "craigslistUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "RssFeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RssFeed_feedId_key" ON "RssFeed"("feedId");

-- CreateIndex
CREATE INDEX "RssFeed_userId_idx" ON "RssFeed"("userId");

-- AddForeignKey
ALTER TABLE "RssFeed" ADD CONSTRAINT "RssFeed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
