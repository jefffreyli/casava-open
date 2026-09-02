import {
  TRUST_CANDIDATE_LIMIT,
  TRUST_CANDIDATE_WINDOW_DAYS,
  TRUST_EVALUATION_VERSION,
  TRUST_FINGERPRINT_VERSION,
  TRUST_RULES_VERSION,
  TRUST_SCHEMA_VERSION,
  DeterministicRuleProvider,
  TrustAssessmentV1,
  TrustFactor,
  TrustListingInput,
  trustAssessmentV1Schema,
  trustListingInputSchema,
} from "../types/trust-assessment.types.js";
import {
  canonicalImageReferences,
  contactFingerprints,
  hasAddressSupport,
  hasContactCorroboration,
  hasImageCorroboration,
  intersects,
  normalizedAddress,
  normalizeTrustText,
  validFingerprintSecret,
} from "./trust-assessment.helpers.js";

const DAY_MS = 24 * 60 * 60 * 1_000;
const DUPLICATE_ANCHOR_ORDER = [
  "contact",
  "image_reference",
  "address_and_details",
] as const;

export interface TrustEvaluationOptions {
  now?: Date;
  fingerprintSecret?: string;
  duplicateProviderAvailable?: boolean;
}

export class TrustAssessmentInputError extends Error {
  constructor() {
    super("Listing data is not valid for trust assessment");
    this.name = "TrustAssessmentInputError";
  }
}

function deterministicFactors(listing: TrustListingInput): TrustFactor[] {
  const locations: Array<["title" | "description", string]> = [
    ["title", listing.title],
    ["description", listing.description],
  ];
  const rules: Array<{
    pattern: RegExp;
    code: TrustFactor["code"];
    title: string;
    explanation: string;
  }> = [
    {
      pattern: /\b(?:wire (?:money|funds|transfer)|gift cards?|bitcoin|cryptocurrency|crypto payment)\b/i,
      code: "irreversible_payment_request",
      title: "Irreversible payment mentioned",
      explanation: "The listing mentions a payment method that can be difficult to recover. Verify the listing before paying.",
    },
    {
      pattern: /(?:\b(?:cannot|can't|unable to)\b.{0,40}\b(?:show|meet|tour)\b)|(?:\bout of (?:the )?(?:country|town)\b.{0,80}\b(?:key|mail|deposit)\b)/i,
      code: "viewing_unavailable",
      title: "Viewing may be unavailable",
      explanation: "The listing may ask you to proceed without an in-person or live viewing. Confirm access independently.",
    },
    {
      pattern: /\b(?:social security number|ssn|bank account|online banking login)\b/i,
      code: "sensitive_information_request",
      title: "Sensitive information requested",
      explanation: "The listing mentions sensitive financial or identity information. Confirm why it is needed before sharing it.",
    },
    {
      pattern: /\b(?:act now|pay immediately|send (?:the )?deposit (?:now|today)|urgent payment)\b/i,
      code: "payment_urgency",
      title: "Urgent payment language",
      explanation: "The listing uses time pressure around payment. Take time to verify the property and recipient.",
    },
  ];

  return rules.flatMap((rule) => {
    const location = locations.find(([, value]) => rule.pattern.test(value));
    return location
      ? [{
          code: rule.code,
          title: rule.title,
          explanation: rule.explanation,
          severity: "review" as const,
          evidence: [{ code: "listing_text_pattern" as const, location: location[0] }],
        }]
      : [];
  });
}

export const deterministicTrustProvider: DeterministicRuleProvider = {
  capability: "deterministic_rules",
  provider: "casava",
  version: TRUST_RULES_VERSION,
  evaluate: deterministicFactors,
};

function boundedCandidates(
  listing: TrustListingInput,
  candidates: TrustListingInput[]
): TrustListingInput[] {
  return candidates
    .filter((candidate) => candidate.id !== listing.id)
    .filter(
      (candidate) => normalizeTrustText(candidate.addressCity) === normalizeTrustText(listing.addressCity)
    )
    .filter(
      (candidate) =>
        Math.abs(candidate.createdAt.getTime() - listing.createdAt.getTime()) <=
        TRUST_CANDIDATE_WINDOW_DAYS * DAY_MS
    )
    .sort((left, right) => {
      const timeOrder = right.createdAt.getTime() - left.createdAt.getTime();
      if (timeOrder !== 0) return timeOrder;
      return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
    })
    .slice(0, TRUST_CANDIDATE_LIMIT);
}

export function evaluateTrustAssessment(
  rawListing: unknown,
  rawCandidates: unknown[],
  options: TrustEvaluationOptions = {}
): TrustAssessmentV1 {
  const parsedListing = trustListingInputSchema.safeParse(rawListing);
  if (!parsedListing.success) throw new TrustAssessmentInputError();
  const listing = parsedListing.data;
  const candidates = boundedCandidates(
    listing,
    rawCandidates.flatMap((candidate) => {
      const parsed = trustListingInputSchema.safeParse(candidate);
      return parsed.success ? [parsed.data] : [];
    })
  );
  const secret = validFingerprintSecret(options.fingerprintSecret);
  const listingContacts = secret ? contactFingerprints(listing, secret) : new Set<string>();
  const listingImages = canonicalImageReferences(listing);
  const listingAddress = normalizedAddress(listing);
  const anchors = new Set<"contact" | "image_reference" | "address_and_details">();
  const matchedIds: string[] = [];

  for (const candidate of candidates) {
    let matched = false;
    if (
      secret &&
      intersects(listingContacts, contactFingerprints(candidate, secret)) &&
      hasContactCorroboration(listing, candidate)
    ) {
      anchors.add("contact");
      matched = true;
    }
    if (
      intersects(listingImages, canonicalImageReferences(candidate)) &&
      hasImageCorroboration(listing, candidate)
    ) {
      anchors.add("image_reference");
      matched = true;
    }
    if (
      listingAddress !== null &&
      listingAddress === normalizedAddress(candidate) &&
      hasAddressSupport(listing, candidate)
    ) {
      anchors.add("address_and_details");
      matched = true;
    }
    if (matched) matchedIds.push(candidate.id);
  }

  const factors = deterministicTrustProvider.evaluate(listing);
  const orderedAnchors = DUPLICATE_ANCHOR_ORDER.filter((anchor) =>
    anchors.has(anchor)
  );
  if (matchedIds.length > 0) {
    factors.push({
      code: "possible_duplicate",
      title: "Possible duplicate listing",
      explanation: "Another recent listing in this city shares a strong listing detail. Compare the original posts before deciding.",
      severity: "notice",
      evidence: orderedAnchors.map((anchor) => ({
        code:
          anchor === "contact"
            ? "shared_contact_fingerprint"
            : anchor === "image_reference"
            ? "shared_image_reference"
            : "matching_address_and_details",
        location: anchor === "contact" ? "contact" : anchor === "image_reference" ? "image" : "address",
      })),
    });
  }

  const duplicateProviderAvailable = options.duplicateProviderAvailable !== false;
  const partial = !secret || !duplicateProviderAvailable;
  const warnings = [
    ...(!secret ? ["contact_fingerprint_not_configured"] : []),
    ...(!duplicateProviderAvailable ? ["duplicate_candidate_lookup_unavailable"] : []),
  ];
  const reviewFactors = factors.filter((factor) => factor.severity === "review").length;
  const riskBand =
    reviewFactors > 1
      ? "multiple_signals"
      : reviewFactors === 1 || matchedIds.length > 0
      ? "review_recommended"
      : partial
      ? "unknown"
      : "no_elevated_signals_observed";

  return trustAssessmentV1Schema.parse({
    schemaVersion: TRUST_SCHEMA_VERSION,
    status: partial ? "partial" : "evaluated",
    riskBand,
    factors,
    evaluationVersion: TRUST_EVALUATION_VERSION,
    rulesVersion: TRUST_RULES_VERSION,
    fingerprintVersion: TRUST_FINGERPRINT_VERSION,
    providers: [
      { capability: "deterministic_rules", provider: "casava", version: TRUST_RULES_VERSION, status: "used" },
      {
        capability: "contact_fingerprint",
        provider: "node-crypto",
        version: TRUST_FINGERPRINT_VERSION,
        status: secret ? "used" : "unavailable",
        ...(!secret ? { detailCode: "missing_or_short_secret" } : {}),
      },
      {
        capability: "image_reference",
        provider: "casava-exact-reference",
        version: "exact-url-v1",
        status: duplicateProviderAvailable ? "used" : "unavailable",
        ...(!duplicateProviderAvailable ? { detailCode: "candidate_lookup_failed" } : {}),
      },
      { capability: "model_classification", provider: "none", version: "not-configured", status: "not_configured" },
    ],
    evaluatedAt: (options.now ?? new Date()).toISOString(),
    ...(matchedIds.length > 0
      ? {
          duplicateCluster: {
            matchedListingCount: matchedIds.length,
            candidateCount: candidates.length,
            candidateLimit: TRUST_CANDIDATE_LIMIT,
            windowDays: TRUST_CANDIDATE_WINDOW_DAYS,
            anchors: orderedAnchors,
          },
        }
      : {}),
    warnings,
  });
}

export function markAssessmentStale(
  assessment: TrustAssessmentV1,
  staleReason: TrustAssessmentV1["staleReason"]
): TrustAssessmentV1 {
  return trustAssessmentV1Schema.parse({
    ...assessment,
    status: "stale",
    riskBand: "unknown",
    staleReason,
    warnings: [...new Set([...assessment.warnings, "assessment_requires_refresh"])],
  });
}
