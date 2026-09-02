-- AddTable
CREATE TABLE "trust_assessments" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "inputDigest" TEXT NOT NULL,
    "evaluationVersion" TEXT NOT NULL,
    "schemaVersion" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "riskBand" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL,
    "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trust_assessments_pkey" PRIMARY KEY ("id")
);

-- Candidate lookup is constrained by city and recording window.
CREATE INDEX "listings_addressCity_createdAt_idx"
    ON "listings"("addressCity", "createdAt");

CREATE INDEX "trust_assessments_listingId_evaluatedAt_idx"
    ON "trust_assessments"("listingId", "evaluatedAt");

CREATE UNIQUE INDEX "trust_assessments_listingId_evaluationVersion_key"
    ON "trust_assessments"("listingId", "evaluationVersion");

ALTER TABLE "trust_assessments"
    ADD CONSTRAINT "trust_assessments_listingId_fkey"
    FOREIGN KEY ("listingId") REFERENCES "listings"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
