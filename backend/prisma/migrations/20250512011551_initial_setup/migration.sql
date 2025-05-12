-- CreateEnum
CREATE TYPE "ListingSource" AS ENUM ('facebook', 'craigslist');

-- CreateEnum
CREATE TYPE "ListingIntent" AS ENUM ('OFFERING', 'LOOKING');

-- CreateEnum
CREATE TYPE "ContactMethod" AS ENUM ('PHONE', 'EMAIL', 'TEXT', 'WHATSAPP', 'MESSENGER', 'OTHER');

-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "casava_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "address_street" TEXT NOT NULL,
    "address_city" TEXT NOT NULL,
    "address_state" TEXT NOT NULL,
    "address_postalCode" INTEGER NOT NULL,
    "address_country" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "availableFrom" TIMESTAMP(3) NOT NULL,
    "availableTo" TIMESTAMP(3) NOT NULL,
    "rooms" INTEGER NOT NULL,
    "bathrooms" DOUBLE PRECISION NOT NULL,
    "amenities" TEXT[],
    "contactMethod" "ContactMethod" NOT NULL,
    "images" TEXT[],
    "parking" BOOLEAN,
    "gender_preference" TEXT,
    "post_time" TEXT NOT NULL,
    "post_url" TEXT NOT NULL,
    "source" "ListingSource" NOT NULL,
    "intent" "ListingIntent" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "userId" TEXT,
    "feed_link" TEXT NOT NULL,

    CONSTRAINT "Listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "type" "ListingSource" NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "group_id" TEXT,
    "max_posts" INTEGER NOT NULL DEFAULT 20,
    "city" TEXT NOT NULL,
    "last_scrape" TIMESTAMP(3),

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RssFeed" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "feedId" TEXT NOT NULL,
    "craigslistUrl" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'craigslist',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "RssFeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Listing_casava_id_key" ON "Listing"("casava_id");

-- CreateIndex
CREATE UNIQUE INDEX "Listing_post_url_key" ON "Listing"("post_url");

-- CreateIndex
CREATE INDEX "Listing_userId_idx" ON "Listing"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Source_url_key" ON "Source"("url");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "RssFeed_feedId_key" ON "RssFeed"("feedId");

-- CreateIndex
CREATE INDEX "RssFeed_userId_idx" ON "RssFeed"("userId");

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RssFeed" ADD CONSTRAINT "RssFeed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
