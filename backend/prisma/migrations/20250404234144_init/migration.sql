-- CreateEnum
CREATE TYPE "ListingSource" AS ENUM ('facebook', 'craigslist');

-- CreateEnum
CREATE TYPE "ListingIntent" AS ENUM ('OFFERING', 'LOOKING');

-- CreateTable
CREATE TABLE "Listing" (
    "id" TEXT NOT NULL,
    "price" TEXT NOT NULL,
    "price_negotiable" BOOLEAN,
    "property_type" TEXT NOT NULL,
    "bedrooms" INTEGER,
    "bathrooms" DOUBLE PRECISION,
    "location" TEXT NOT NULL,
    "available_from" TEXT NOT NULL,
    "available_until" TEXT NOT NULL,
    "utilities_included" BOOLEAN,
    "parking" BOOLEAN,
    "gender_preference" TEXT,
    "post_time" TEXT NOT NULL,
    "post_url" TEXT NOT NULL,
    "image_url" TEXT[],
    "description" TEXT,
    "contact_info" TEXT,
    "security_deposit" TEXT,
    "user_name" TEXT,
    "source" "ListingSource" NOT NULL DEFAULT 'craigslist',
    "intent" "ListingIntent" NOT NULL DEFAULT 'OFFERING',
    "attachments" JSONB,
    "title" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "external_id" TEXT,
    "safety_score" DOUBLE PRECISION,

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

-- CreateIndex
CREATE UNIQUE INDEX "Listing_post_url_key" ON "Listing"("post_url");
