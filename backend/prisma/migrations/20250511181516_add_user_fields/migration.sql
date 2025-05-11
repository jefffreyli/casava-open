-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE INDEX "Listing_userId_idx" ON "Listing"("userId");

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
