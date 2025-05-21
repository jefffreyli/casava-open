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
