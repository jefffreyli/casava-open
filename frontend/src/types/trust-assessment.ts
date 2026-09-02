import { z } from "zod";

const trustFactorSchema = z.object({
  code: z.string(),
  title: z.string(),
  explanation: z.string(),
  severity: z.enum(["notice", "review"]),
  evidence: z.array(
    z.object({
      code: z.string(),
      location: z.string(),
    })
  ),
});

export const trustAssessmentSchema = z.object({
  schemaVersion: z.literal("1.0"),
  status: z.enum(["evaluated", "partial", "unavailable", "stale"]),
  riskBand: z.enum([
    "no_elevated_signals_observed",
    "review_recommended",
    "multiple_signals",
    "unknown",
  ]),
  factors: z.array(trustFactorSchema),
  evaluationVersion: z.string(),
  rulesVersion: z.string(),
  fingerprintVersion: z.string(),
  providers: z.array(
    z.object({
      capability: z.string(),
      provider: z.string(),
      version: z.string(),
      status: z.enum(["used", "unavailable", "not_configured"]),
      detailCode: z.string().optional(),
    })
  ),
  evaluatedAt: z.string().datetime(),
  duplicateCluster: z
    .object({
      matchedListingCount: z.number().int().positive(),
      candidateCount: z.number().int().positive(),
      candidateLimit: z.number().int().positive(),
      windowDays: z.number().int().positive(),
      anchors: z.array(z.string()),
    })
    .optional(),
  warnings: z.array(z.string()),
  staleReason: z.string().optional(),
});

export type TrustAssessment = z.infer<typeof trustAssessmentSchema>;
