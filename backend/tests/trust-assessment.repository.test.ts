import { describe, expect, it } from "vitest";
import {
  PrismaTrustAssessmentRepository,
  TrustAssessmentPrismaClient,
  assessmentInputDigest,
  evaluateTrustAssessment,
} from "../src/services/trust-assessment.service.js";
import {
  TRUST_EVALUATION_VERSION,
  TrustListingInput,
} from "../src/types/trust-assessment.types.js";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const SECRET = "test-only-secret-with-at-least-32-bytes";

function listing(overrides: Partial<TrustListingInput>): TrustListingInput {
  return {
    id: "listing-1",
    title: "Sunny furnished studio near campus",
    description: "Available to view.",
    addressStreet: "123 College Street",
    addressCity: "Toronto",
    addressPostalCode: 10001,
    price: "$1,500",
    rooms: 1,
    images: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

interface PersistedRow {
  id: string;
  listingId: string;
  evaluationVersion: string;
  inputDigest: string;
  payload: unknown;
  sourceUpdatedAt: Date;
  [key: string]: unknown;
}

function transactionalClient() {
  const rows = new Map<string, PersistedRow>();
  let transactionTail = Promise.resolve();
  const keyFor = (row: Pick<PersistedRow, "listingId" | "evaluationVersion">) =>
    `${row.listingId}:${row.evaluationVersion}`;
  const delegate = {
    async createMany(raw: unknown) {
      const { data } = raw as { data: PersistedRow[] };
      for (const row of data) {
        const key = keyFor(row);
        if (!rows.has(key)) rows.set(key, { ...row });
      }
      return { count: data.length };
    },
    async updateMany(raw: unknown) {
      const input = raw as {
        where: {
          listingId: string;
          evaluationVersion: string;
          sourceUpdatedAt: { lte: Date };
        };
        data: Partial<PersistedRow>;
      };
      const key = `${input.where.listingId}:${input.where.evaluationVersion}`;
      const current = rows.get(key);
      if (
        current &&
        current.sourceUpdatedAt.getTime() <=
          input.where.sourceUpdatedAt.lte.getTime()
      ) {
        rows.set(key, { ...current, ...input.data });
        return { count: 1 };
      }
      return { count: 0 };
    },
    async findUniqueOrThrow(raw: unknown) {
      const input = raw as {
        where: {
          listingId_evaluationVersion: {
            listingId: string;
            evaluationVersion: string;
          };
        };
      };
      const row = rows.get(keyFor(input.where.listingId_evaluationVersion));
      if (!row) throw new Error("Synthetic row not found");
      return {
        inputDigest: row.inputDigest,
        evaluationVersion: row.evaluationVersion,
        payload: row.payload,
        sourceUpdatedAt: row.sourceUpdatedAt,
      };
    },
  };
  const client = {
    async $transaction<T>(
      operation: (transaction: { trustAssessment: typeof delegate }) => Promise<T>
    ): Promise<T> {
      let release: () => void = () => undefined;
      const previous = transactionTail;
      transactionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        return await operation({ trustAssessment: delegate });
      } finally {
        release();
      }
    },
  };
  return {
    rows,
    client: client as unknown as TrustAssessmentPrismaClient,
  };
}

describe("Prisma trust assessment repository transaction", () => {
  it("keeps one composite-key row and rejects an older concurrent snapshot", async () => {
    const harness = transactionalClient();
    const repository = new PrismaTrustAssessmentRepository(harness.client);
    const newer = listing({
      title: "New source snapshot",
      updatedAt: new Date(NOW.getTime() + 2_000),
    });
    const older = listing({ title: "Old source snapshot", updatedAt: NOW });

    await Promise.all([
      repository.upsert({
        listingId: newer.id,
        inputDigest: assessmentInputDigest(newer, SECRET),
        sourceUpdatedAt: newer.updatedAt,
        assessment: evaluateTrustAssessment(newer, [], {
          fingerprintSecret: SECRET,
          now: NOW,
        }),
      }),
      repository.upsert({
        listingId: older.id,
        inputDigest: assessmentInputDigest(older, SECRET),
        sourceUpdatedAt: older.updatedAt,
        assessment: evaluateTrustAssessment(older, [], {
          fingerprintSecret: SECRET,
          now: NOW,
        }),
      }),
    ]);

    expect(harness.rows.size).toBe(1);
    const stored = harness.rows.get(`${newer.id}:${TRUST_EVALUATION_VERSION}`);
    expect(stored?.sourceUpdatedAt).toEqual(newer.updatedAt);
    expect(stored?.inputDigest).toBe(assessmentInputDigest(newer, SECRET));
  });
});
