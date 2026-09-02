import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  TRUST_CANDIDATE_LIMIT,
  TRUST_CANDIDATE_WINDOW_DAYS,
  TRUST_EVALUATION_VERSION,
  TrustAssessmentV1,
  TrustListingInput,
} from "../types/trust-assessment.types.js";
import { prisma } from "../utils/prisma.js";

const DAY_MS = 24 * 60 * 60 * 1_000;

export interface StoredTrustAssessment {
  inputDigest: string;
  evaluationVersion: string;
  payload: unknown;
  sourceUpdatedAt: Date;
}

type TrustAssessmentPersistenceDelegate = Pick<
  typeof prisma.trustAssessment,
  "createMany" | "updateMany" | "findUniqueOrThrow"
>;

export interface TrustAssessmentPrismaClient {
  trustAssessment: Pick<
    typeof prisma.trustAssessment,
    "findUnique" | "findFirst"
  >;
  listing: Pick<typeof prisma.listing, "findMany">;
  $transaction<T>(
    operation: (transaction: {
      trustAssessment: TrustAssessmentPersistenceDelegate;
    }) => Promise<T>
  ): Promise<T>;
}

export interface TrustAssessmentRepository {
  findByVersion(
    listingId: string,
    evaluationVersion: string
  ): Promise<StoredTrustAssessment | null>;
  findLatest(listingId: string): Promise<StoredTrustAssessment | null>;
  findCandidates(listing: TrustListingInput): Promise<TrustListingInput[]>;
  upsert(input: {
    listingId: string;
    inputDigest: string;
    sourceUpdatedAt: Date;
    assessment: TrustAssessmentV1;
  }): Promise<StoredTrustAssessment>;
}

export class PrismaTrustAssessmentRepository implements TrustAssessmentRepository {
  constructor(
    private readonly client: TrustAssessmentPrismaClient =
      prisma as unknown as TrustAssessmentPrismaClient
  ) {}

  async findByVersion(listingId: string, evaluationVersion: string) {
    return this.client.trustAssessment.findUnique({
      where: { listingId_evaluationVersion: { listingId, evaluationVersion } },
      select: { inputDigest: true, evaluationVersion: true, payload: true, sourceUpdatedAt: true },
    });
  }

  async findLatest(listingId: string) {
    return this.client.trustAssessment.findFirst({
      where: { listingId },
      orderBy: { evaluatedAt: "desc" },
      select: { inputDigest: true, evaluationVersion: true, payload: true, sourceUpdatedAt: true },
    });
  }

  async findCandidates(listing: TrustListingInput): Promise<TrustListingInput[]> {
    const windowMs = TRUST_CANDIDATE_WINDOW_DAYS * DAY_MS;
    return this.client.listing.findMany({
      where: {
        id: { not: listing.id },
        // Exact equality allows PostgreSQL to use the (addressCity, createdAt)
        // B-tree. Ingestion supplies the city's canonical stored spelling.
        addressCity: listing.addressCity,
        createdAt: {
          gte: new Date(listing.createdAt.getTime() - windowMs),
          lte: new Date(listing.createdAt.getTime() + windowMs),
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: TRUST_CANDIDATE_LIMIT,
      select: {
        id: true,
        title: true,
        description: true,
        addressStreet: true,
        addressCity: true,
        addressPostalCode: true,
        price: true,
        rooms: true,
        images: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async upsert(input: {
    listingId: string;
    inputDigest: string;
    sourceUpdatedAt: Date;
    assessment: TrustAssessmentV1;
  }) {
    const payload = input.assessment as unknown as Prisma.InputJsonValue;
    const data = {
      inputDigest: input.inputDigest,
      schemaVersion: input.assessment.schemaVersion,
      status: input.assessment.status,
      riskBand: input.assessment.riskBand,
      payload,
      evaluatedAt: new Date(input.assessment.evaluatedAt),
      sourceUpdatedAt: input.sourceUpdatedAt,
    };

    return this.client.$transaction(async (transaction) => {
      await transaction.trustAssessment.createMany({
        data: [
          {
            id: randomUUID(),
            listingId: input.listingId,
            evaluationVersion: TRUST_EVALUATION_VERSION,
            ...data,
          },
        ],
        skipDuplicates: true,
      });
      await transaction.trustAssessment.updateMany({
        where: {
          listingId: input.listingId,
          evaluationVersion: TRUST_EVALUATION_VERSION,
          sourceUpdatedAt: { lte: input.sourceUpdatedAt },
        },
        data,
      });
      return transaction.trustAssessment.findUniqueOrThrow({
        where: {
          listingId_evaluationVersion: {
            listingId: input.listingId,
            evaluationVersion: TRUST_EVALUATION_VERSION,
          },
        },
        select: {
          inputDigest: true,
          evaluationVersion: true,
          payload: true,
          sourceUpdatedAt: true,
        },
      });
    });
  }
}
