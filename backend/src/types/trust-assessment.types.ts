import { z } from "zod";

export const TRUST_SCHEMA_VERSION = "1.0" as const;
export const TRUST_EVALUATION_VERSION = "deterministic-2026-09-01" as const;
export const TRUST_RULES_VERSION = "rules-2026-09-01" as const;
export const TRUST_FINGERPRINT_VERSION = "contact-hmac-sha256-v1" as const;
export const TRUST_CANDIDATE_LIMIT = 100;
export const TRUST_CANDIDATE_WINDOW_DAYS = 90;
export const TRUST_MAX_ASSESSMENT_AGE_HOURS = 24;
export const TRUST_MIN_FINGERPRINT_SECRET_BYTES = 32;

const trustFactorSchema = z
  .object({
    code: z.enum([
      "irreversible_payment_request",
      "viewing_unavailable",
      "sensitive_information_request",
      "payment_urgency",
      "possible_duplicate",
    ]),
    title: z.string().min(1).max(80),
    explanation: z.string().min(1).max(240),
    severity: z.enum(["notice", "review"]),
    evidence: z
      .array(
        z
          .object({
            code: z.enum([
              "listing_text_pattern",
              "shared_contact_fingerprint",
              "shared_image_reference",
              "matching_address_and_details",
            ]),
            location: z.enum([
              "title",
              "description",
              "contact",
              "image",
              "address",
            ]),
          })
          .strict()
      )
      .max(4),
  })
  .strict();

const providerMetadataSchema = z
  .object({
    capability: z.enum([
      "deterministic_rules",
      "contact_fingerprint",
      "image_reference",
      "model_classification",
    ]),
    provider: z.string().min(1).max(80),
    version: z.string().min(1).max(80),
    status: z.enum(["used", "unavailable", "not_configured"]),
    detailCode: z.string().min(1).max(80).optional(),
  })
  .strict();

export const trustAssessmentV1Schema = z
  .object({
    schemaVersion: z.literal(TRUST_SCHEMA_VERSION),
    status: z.enum(["evaluated", "partial", "unavailable", "stale"]),
    riskBand: z.enum([
      "no_elevated_signals_observed",
      "review_recommended",
      "multiple_signals",
      "unknown",
    ]),
    factors: z.array(trustFactorSchema).max(12),
    evaluationVersion: z.literal(TRUST_EVALUATION_VERSION),
    rulesVersion: z.literal(TRUST_RULES_VERSION),
    fingerprintVersion: z.literal(TRUST_FINGERPRINT_VERSION),
    providers: z.array(providerMetadataSchema).max(8),
    evaluatedAt: z.string().datetime(),
    duplicateCluster: z
      .object({
        matchedListingCount: z.number().int().min(1).max(TRUST_CANDIDATE_LIMIT),
        candidateCount: z.number().int().min(1).max(TRUST_CANDIDATE_LIMIT),
        candidateLimit: z.literal(TRUST_CANDIDATE_LIMIT),
        windowDays: z.literal(TRUST_CANDIDATE_WINDOW_DAYS),
        anchors: z
          .array(z.enum(["contact", "image_reference", "address_and_details"]))
          .min(1)
          .max(3),
      })
      .strict()
      .optional(),
    warnings: z.array(z.string().min(1).max(80)).max(12),
    staleReason: z
      .enum([
        "listing_changed",
        "evaluation_version_changed",
        "invalid_stored_assessment",
        "assessment_expired",
      ])
      .optional(),
  })
  .strict();

export type TrustAssessmentV1 = z.infer<typeof trustAssessmentV1Schema>;
export type TrustFactor = z.infer<typeof trustFactorSchema>;

function boundedListingProjection(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const input = raw as Record<string, unknown>;
  const truncate = (value: unknown, limit: number) =>
    typeof value === "string" ? value.slice(0, limit) : value;
  return {
    ...input,
    title: truncate(input.title, 512),
    description: truncate(input.description, 50_000),
    addressStreet: truncate(input.addressStreet, 512),
    addressCity: truncate(input.addressCity, 200),
    price: truncate(input.price, 100),
    images: Array.isArray(input.images)
      ? input.images.slice(0, 20).map((image) => truncate(image, 2_048))
      : input.images,
  };
}

const boundedTrustListingSchema = z
  .object({
    id: z.string().min(1).max(200),
    title: z.string().min(1).max(512),
    description: z.string().max(50_000),
    addressStreet: z.string().max(512),
    addressCity: z.string().min(1).max(200),
    addressPostalCode: z.number().int(),
    price: z.string().max(100),
    rooms: z.number().int().min(0).max(100),
    images: z.array(z.string().max(2_048)).max(20),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
  });

export const trustListingInputSchema = z.preprocess(
  boundedListingProjection,
  boundedTrustListingSchema
);

export type TrustListingInput = z.infer<typeof trustListingInputSchema>;

export interface TrustSignalProvider {
  readonly capability:
    | "deterministic_rules"
    | "contact_fingerprint"
    | "image_reference"
    | "model_classification";
  readonly provider: string;
  readonly version: string;
}

export interface DeterministicRuleProvider extends TrustSignalProvider {
  readonly capability: "deterministic_rules";
  evaluate(listing: TrustListingInput): TrustFactor[];
}

export interface ModelClassificationProvider extends TrustSignalProvider {
  readonly capability: "model_classification";
  evaluate(listing: TrustListingInput): Promise<TrustFactor[]>;
}

export interface ImageFingerprintProvider extends TrustSignalProvider {
  readonly capability: "image_reference";
  fingerprint(imageReference: string): Promise<string | null>;
}
