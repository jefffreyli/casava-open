-- CreateEnum
CREATE TYPE "ListingSource" AS ENUM ('facebook', 'craigslist');

-- CreateEnum
CREATE TYPE "ListingIntent" AS ENUM ('OFFERING', 'LOOKING');

-- CreateEnum
CREATE TYPE "ContactMethod" AS ENUM ('PHONE', 'EMAIL', 'TEXT', 'WHATSAPP', 'MESSENGER', 'OTHER');

-- CreateEnum
CREATE TYPE "ScrapeStatus" AS ENUM ('IDLE', 'RUNNING', 'SUCCESS', 'FAILED', 'DISABLED');

-- CreateEnum
CREATE TYPE "InitialScrapeStatus" AS ENUM ('NONE', 'PENDING', 'FETCHING_LISTINGS', 'PROCESSING_LISTINGS', 'SAVING_LISTINGS', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refreshToken" TEXT,
    "accessToken" TEXT,
    "expiresAt" INTEGER,
    "tokenType" TEXT,
    "scope" TEXT,
    "idToken" TEXT,
    "sessionState" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jwt_blacklist" (
    "jti" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jwt_blacklist_pkey" PRIMARY KEY ("jti")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" TEXT NOT NULL,
    "casavaId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "addressStreet" TEXT NOT NULL,
    "addressCity" TEXT NOT NULL,
    "addressState" TEXT NOT NULL,
    "addressPostalCode" INTEGER NOT NULL,
    "addressCountry" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "availableFrom" TIMESTAMP(3) NOT NULL,
    "availableTo" TIMESTAMP(3) NOT NULL,
    "rooms" INTEGER NOT NULL,
    "bathrooms" DOUBLE PRECISION NOT NULL,
    "amenities" TEXT[],
    "contactMethod" "ContactMethod" NOT NULL,
    "images" TEXT[],
    "parking" BOOLEAN,
    "genderPreference" TEXT,
    "postTime" TEXT NOT NULL,
    "postUrl" TEXT NOT NULL,
    "source" "ListingSource" NOT NULL,
    "intent" "ListingIntent" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT,
    "feedId" TEXT NOT NULL,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sources" (
    "id" TEXT NOT NULL,
    "type" "ListingSource" NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "groupId" TEXT,
    "maxPosts" INTEGER NOT NULL DEFAULT 20,
    "city" TEXT NOT NULL,
    "lastScrape" TIMESTAMP(3),

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feeds" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "cronEnabled" BOOLEAN NOT NULL DEFAULT true,
    "cronSchedule" TEXT,
    "lastScrapedAt" TIMESTAMP(3),
    "nextScrapeAt" TIMESTAMP(3),
    "scrapeStatus" "ScrapeStatus" NOT NULL DEFAULT 'IDLE',
    "lastScrapeError" TEXT,
    "lastScrapedFirstPageSnapshot" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "initialScrapeStatus" "InitialScrapeStatus" NOT NULL DEFAULT 'NONE',
    "initialScrapeProgress" INTEGER,
    "initialScrapeMessage" TEXT,
    "initialScrapeStartedAt" TIMESTAMP(3),
    "initialScrapeEndedAt" TIMESTAMP(3),

    CONSTRAINT "feeds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_UserSavedListings" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_UserSavedListings_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_providerAccountId_key" ON "accounts"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_sessionToken_key" ON "sessions"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_token_key" ON "verification_tokens"("token");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_identifier_token_key" ON "verification_tokens"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "listings_casavaId_key" ON "listings"("casavaId");

-- CreateIndex
CREATE UNIQUE INDEX "listings_postUrl_key" ON "listings"("postUrl");

-- CreateIndex
CREATE INDEX "listings_price_idx" ON "listings"("price");

-- CreateIndex
CREATE INDEX "listings_availableFrom_idx" ON "listings"("availableFrom");

-- CreateIndex
CREATE INDEX "listings_availableTo_idx" ON "listings"("availableTo");

-- CreateIndex
CREATE INDEX "listings_rooms_idx" ON "listings"("rooms");

-- CreateIndex
CREATE INDEX "listings_bathrooms_idx" ON "listings"("bathrooms");

-- CreateIndex
CREATE INDEX "listings_addressCity_idx" ON "listings"("addressCity");

-- CreateIndex
CREATE INDEX "listings_source_idx" ON "listings"("source");

-- CreateIndex
CREATE INDEX "listings_intent_idx" ON "listings"("intent");

-- CreateIndex
CREATE INDEX "listings_createdAt_idx" ON "listings"("createdAt");

-- CreateIndex
CREATE INDEX "listings_feedId_idx" ON "listings"("feedId");

-- CreateIndex
CREATE INDEX "listings_feedId_createdAt_idx" ON "listings"("feedId", "createdAt");

-- CreateIndex
CREATE INDEX "listings_userId_idx" ON "listings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "sources_url_key" ON "sources"("url");

-- CreateIndex
CREATE INDEX "feeds_userId_idx" ON "feeds"("userId");

-- CreateIndex
CREATE INDEX "feeds_cronEnabled_nextScrapeAt_idx" ON "feeds"("cronEnabled", "nextScrapeAt");

-- CreateIndex
CREATE INDEX "_UserSavedListings_B_index" ON "_UserSavedListings"("B");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_feedId_fkey" FOREIGN KEY ("feedId") REFERENCES "feeds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeds" ADD CONSTRAINT "feeds_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feeds" ADD CONSTRAINT "feeds_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_UserSavedListings" ADD CONSTRAINT "_UserSavedListings_A_fkey" FOREIGN KEY ("A") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_UserSavedListings" ADD CONSTRAINT "_UserSavedListings_B_fkey" FOREIGN KEY ("B") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
