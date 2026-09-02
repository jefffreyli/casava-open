import { environment } from "../config/environment.js";
import {
  TRUST_EVALUATION_VERSION,
  TRUST_FINGERPRINT_VERSION,
  TRUST_MAX_ASSESSMENT_AGE_HOURS,
  TRUST_RULES_VERSION,
  TRUST_SCHEMA_VERSION,
  TrustAssessmentV1,
  TrustListingInput,
  trustAssessmentV1Schema,
  trustListingInputSchema,
} from "../types/trust-assessment.types.js";
import logger from "../utils/logger.js";
import {
  TrustAssessmentInputError,
  evaluateTrustAssessment,
  markAssessmentStale,
} from "./trust-assessment.evaluator.js";
import {
  assessmentInputDigest,
  validFingerprintSecret,
} from "./trust-assessment.helpers.js";
import {
  PrismaTrustAssessmentRepository,
  StoredTrustAssessment,
  TrustAssessmentRepository,
} from "./trust-assessment.repository.js";

export { evaluateTrustAssessment, markAssessmentStale } from "./trust-assessment.evaluator.js";
export { assessmentInputDigest } from "./trust-assessment.helpers.js";
export {
  PrismaTrustAssessmentRepository,
  TrustAssessmentPrismaClient,
  TrustAssessmentRepository,
} from "./trust-assessment.repository.js";

const MAX_ASSESSMENT_AGE_MS = TRUST_MAX_ASSESSMENT_AGE_HOURS * 60 * 60 * 1_000;

function isAssessmentFresh(assessment: TrustAssessmentV1, now: Date): boolean {
  const evaluatedAt = Date.parse(assessment.evaluatedAt);
  const age = now.getTime() - evaluatedAt;
  return Number.isFinite(evaluatedAt) && age >= -5 * 60 * 1_000 && age <= MAX_ASSESSMENT_AGE_MS;
}

function getFingerprintSecret(
  configuredSecret = environment.TRUST_FINGERPRINT_SECRET
): string | undefined {
  return validFingerprintSecret(configuredSecret);
}

function unavailableAssessment(now: Date): TrustAssessmentV1 {
  return trustAssessmentV1Schema.parse({
    schemaVersion: TRUST_SCHEMA_VERSION,
    status: "unavailable",
    riskBand: "unknown",
    factors: [],
    evaluationVersion: TRUST_EVALUATION_VERSION,
    rulesVersion: TRUST_RULES_VERSION,
    fingerprintVersion: TRUST_FINGERPRINT_VERSION,
    providers: [
      {
        capability: "deterministic_rules",
        provider: "casava",
        version: TRUST_RULES_VERSION,
        status: "unavailable",
        detailCode: "invalid_stored_assessment",
      },
    ],
    evaluatedAt: now.toISOString(),
    warnings: ["invalid_stored_assessment"],
  });
}

export class TrustAssessmentService {
  constructor(
    private readonly repository: TrustAssessmentRepository,
    private readonly fingerprintSecret = getFingerprintSecret(),
    private readonly now: () => Date = () => new Date()
  ) {}

  private parseListing(rawListing: unknown): TrustListingInput {
    const parsed = trustListingInputSchema.safeParse(rawListing);
    if (!parsed.success) throw new TrustAssessmentInputError();
    return parsed.data;
  }

  private parseStored(stored: StoredTrustAssessment): TrustAssessmentV1 {
    const parsed = trustAssessmentV1Schema.safeParse(stored.payload);
    return parsed.success ? parsed.data : unavailableAssessment(this.now());
  }

  async evaluateAndPersist(
    rawListing: unknown,
    options: { force?: boolean } = {}
  ): Promise<TrustAssessmentV1> {
    const listing = this.parseListing(rawListing);
    const inputDigest = assessmentInputDigest(listing, this.fingerprintSecret);
    const existing = await this.repository.findByVersion(
      listing.id,
      TRUST_EVALUATION_VERSION
    );
    if (existing?.inputDigest === inputDigest && !options.force) {
      const cached = this.parseStored(existing);
      if (cached.status !== "unavailable" && isAssessmentFresh(cached, this.now())) {
        if (existing.sourceUpdatedAt.getTime() < listing.updatedAt.getTime()) {
          const touched = await this.repository.upsert({
            listingId: listing.id,
            inputDigest,
            sourceUpdatedAt: listing.updatedAt,
            assessment: cached,
          });
          return this.parseStored(touched);
        }
        return cached;
      }
    }

    let candidates: TrustListingInput[] = [];
    let duplicateProviderAvailable = true;
    try {
      candidates = await this.repository.findCandidates(listing);
    } catch (error) {
      duplicateProviderAvailable = false;
      logger.warn("[TrustAssessment] Candidate lookup unavailable", {
        listingId: listing.id,
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
    }

    const assessment = evaluateTrustAssessment(listing, candidates, {
      fingerprintSecret: this.fingerprintSecret,
      duplicateProviderAvailable,
      now: this.now(),
    });
    const stored = await this.repository.upsert({
      listingId: listing.id,
      inputDigest,
      sourceUpdatedAt: listing.updatedAt,
      assessment,
    });
    return this.parseStored(stored);
  }

  async getForListing(rawListing: unknown): Promise<TrustAssessmentV1> {
    const listing = this.parseListing(rawListing);
    const expectedDigest = assessmentInputDigest(listing, this.fingerprintSecret);
    const current = await this.repository.findByVersion(
      listing.id,
      TRUST_EVALUATION_VERSION
    );
    if (current) {
      const assessment = this.parseStored(current);
      if (current.inputDigest !== expectedDigest) {
        return markAssessmentStale(assessment, "listing_changed");
      }
      if (assessment.status !== "unavailable" && isAssessmentFresh(assessment, this.now())) {
        return assessment;
      }
      try {
        return await this.evaluateAndPersist(listing, { force: true });
      } catch (error) {
        logger.warn("[TrustAssessment] Expired assessment refresh failed", {
          listingId: listing.id,
          errorType: error instanceof Error ? error.name : "UnknownError",
        });
        return markAssessmentStale(
          assessment,
          assessment.status === "unavailable"
            ? "invalid_stored_assessment"
            : "assessment_expired"
        );
      }
    }

    const previous = await this.repository.findLatest(listing.id);
    if (previous) {
      return markAssessmentStale(
        this.parseStored(previous),
        "evaluation_version_changed"
      );
    }
    return this.evaluateAndPersist(listing);
  }
}

export const trustAssessmentService = new TrustAssessmentService(
  new PrismaTrustAssessmentRepository()
);
