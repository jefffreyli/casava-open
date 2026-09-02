import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  TrustAssessmentRepository,
  TrustAssessmentService,
  assessmentInputDigest,
  evaluateTrustAssessment,
  markAssessmentStale,
} from "../src/services/trust-assessment.service.js";
import {
  TRUST_EVALUATION_VERSION,
  TrustAssessmentV1,
  TrustListingInput,
  trustAssessmentV1Schema,
} from "../src/types/trust-assessment.types.js";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const SECRET = "test-only-secret-with-at-least-32-bytes";

function listing(overrides: Partial<TrustListingInput> = {}): TrustListingInput {
  return {
    id: "listing-1",
    title: "Sunny furnished studio near campus",
    description: "Available for a quiet tenant. Schedule a viewing in person.",
    addressStreet: "123 College Street",
    addressCity: "Toronto",
    addressPostalCode: 10001,
    price: "$1,500",
    rooms: 1,
    images: ["https://images.example.test/studio.jpg"],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe("deterministic trust assessment", () => {
  it("returns identical output for the same listing, version, and evaluation time", () => {
    const first = evaluateTrustAssessment(listing(), [], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    const second = evaluateTrustAssessment(listing(), [], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    expect(second).toEqual(first);
    expect(trustAssessmentV1Schema.parse(first).evaluationVersion).toBe(
      TRUST_EVALUATION_VERSION
    );
  });

  it("serializes equivalent duplicate candidate sets in canonical order", () => {
    const subject = listing({
      description: "Contact stable@example.test to arrange a viewing.",
    });
    const candidates = [
      listing({
        id: "candidate-z",
        description: "Contact stable@example.test to arrange a viewing.",
      }),
      listing({
        id: "candidate-a",
        images: ["https://images.example.test/studio.jpg"],
      }),
    ];
    const first = evaluateTrustAssessment(subject, candidates, {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    const second = evaluateTrustAssessment(subject, [...candidates].reverse(), {
      fingerprintSecret: SECRET,
      now: NOW,
    });

    expect(second).toEqual(first);
    expect(first.duplicateCluster?.anchors).toEqual([
      "contact",
      "image_reference",
      "address_and_details",
    ]);
  });

  it("marks results partial and unknown when contact matching is unavailable", () => {
    const result = evaluateTrustAssessment(listing(), [], { now: NOW });
    expect(result.status).toBe("partial");
    expect(result.riskBand).toBe("unknown");
    expect(result.warnings).toContain("contact_fingerprint_not_configured");
  });

  it("rejects a short fingerprint secret at the pure evaluator boundary", () => {
    const result = evaluateTrustAssessment(listing(), [], {
      fingerprintSecret: "too-short",
      now: NOW,
    });
    expect(result.status).toBe("partial");
    expect(result.riskBand).toBe("unknown");
  });

  it("never exposes raw contacts or their keyed fingerprints", () => {
    const email = "private.person@example.test";
    const phone = "+1 (416) 555-0199";
    const result = evaluateTrustAssessment(
      listing({ description: `Email ${email} or call ${phone}. Send a wire transfer.` }),
      [],
      { fingerprintSecret: SECRET, now: NOW }
    );
    const serialized = JSON.stringify(result);
    const emailDigest = createHmac("sha256", SECRET)
      .update(`email:${email}`)
      .digest("base64url");
    expect(serialized).not.toContain(email);
    expect(serialized).not.toContain("4165550199");
    expect(serialized).not.toContain(emailDigest);
    expect(serialized).toContain("irreversible_payment_request");
  });

  it("clusters a synthetic near duplicate using an ephemeral contact fingerprint", () => {
    const primary = listing({
      title: "Sunny furnished studio near College campus",
      description: "Contact duplicate@example.test to arrange a tour.",
    });
    const duplicate = listing({
      id: "listing-2",
      title: "Furnished sunny studio beside College campus",
      description: "Questions? duplicate@example.test",
      addressStreet: "999 Other Street",
      images: ["https://images.example.test/other.jpg"],
    });
    const result = evaluateTrustAssessment(primary, [duplicate], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    expect(result.duplicateCluster?.matchedListingCount).toBe(1);
    expect(result.duplicateCluster?.anchors).toContain("contact");
  });

  it("does not cluster separate properties that only share a manager contact", () => {
    const managerContact = "manager@example.test";
    const result = evaluateTrustAssessment(
      listing({ description: `Contact ${managerContact} for this studio.` }),
      [
        listing({
          id: "listing-2",
          title: "Two-bedroom basement flat by the lake",
          description: `Contact ${managerContact} for this apartment.`,
          addressStreet: "999 Other Street",
          addressPostalCode: 10002,
          price: "$2,400",
          rooms: 2,
          images: ["https://images.example.test/other.jpg"],
        }),
      ],
      { fingerprintSecret: SECRET, now: NOW }
    );
    expect(result.duplicateCluster).toBeUndefined();
  });

  it("does not cluster ordinary listings that only share common rental wording", () => {
    const ordinary = listing({
      id: "listing-2",
      title: "Sunny apartment available for rent",
      addressStreet: "987 Harbour Avenue",
      addressPostalCode: 10002,
      price: "$2,400",
      rooms: 2,
      images: ["https://images.example.test/two.jpg"],
    });
    const result = evaluateTrustAssessment(listing(), [ordinary], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    expect(result.duplicateCluster).toBeUndefined();
  });

  it("does not cluster a shared placeholder image even with matching price and rooms", () => {
    const placeholder = "https://placeholder.example.test/no-image.png";
    const result = evaluateTrustAssessment(
      listing({ images: [placeholder] }),
      [
        listing({
          id: "listing-2",
          title: "Completely different unit",
          addressStreet: "999 Other Street",
          addressPostalCode: 10002,
          images: [placeholder],
        }),
      ],
      { fingerprintSecret: SECRET, now: NOW }
    );
    expect(result.duplicateCluster).toBeUndefined();
  });

  it("requires corroboration for a shared non-placeholder image", () => {
    const sharedImage = "https://images.example.test/shared.jpg";
    const result = evaluateTrustAssessment(
      listing({ images: [sharedImage] }),
      [
        listing({
          id: "listing-2",
          title: "Basement flat by the lake",
          addressStreet: "999 Other Street",
          addressPostalCode: 10002,
          price: "$2,400",
          rooms: 2,
          images: [sharedImage],
        }),
      ],
      { fingerprintSecret: SECRET, now: NOW }
    );
    expect(result.duplicateCluster).toBeUndefined();
  });

  it("accepts an oversized stored projection by truncating bounded fields", () => {
    const result = evaluateTrustAssessment(
      listing({
        description: "x".repeat(60_000),
        images: Array.from({ length: 25 }, (_, index) =>
          `https://images.example.test/${index}.jpg`
        ),
      }),
      [],
      { fingerprintSecret: SECRET, now: NOW }
    );
    expect(result.status).toBe("evaluated");
  });

  it("hard-limits duplicate candidates", () => {
    const candidates = Array.from({ length: 120 }, (_, index) =>
      listing({ id: `candidate-${index}`, description: "same@example.test" })
    );
    const result = evaluateTrustAssessment(
      listing({ description: "same@example.test" }),
      candidates,
      { fingerprintSecret: SECRET, now: NOW }
    );
    expect(result.duplicateCluster?.candidateCount).toBe(100);
    expect(result.duplicateCluster?.matchedListingCount).toBe(100);
  });

  it("rejects invalid listing data at the boundary", () => {
    expect(() => evaluateTrustAssessment({ id: "only-an-id" }, [], { now: NOW })).toThrow(
      "Listing data is not valid"
    );
  });

  it("marks an assessment stale without retaining a low-risk band", () => {
    const fresh = evaluateTrustAssessment(listing(), [], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    const stale = markAssessmentStale(fresh, "evaluation_version_changed");
    expect(stale.status).toBe("stale");
    expect(stale.riskBand).toBe("unknown");
  });
});

class MemoryRepository implements TrustAssessmentRepository {
  records = new Map<
    string,
    {
      inputDigest: string;
      evaluationVersion: string;
      payload: unknown;
      sourceUpdatedAt: Date;
    }
  >();
  upsertCalls = 0;
  candidateCalls = 0;
  failCandidates = false;

  async findByVersion(listingId: string, evaluationVersion: string) {
    return this.records.get(`${listingId}:${evaluationVersion}`) ?? null;
  }

  async findLatest(listingId: string) {
    return (
      [...this.records.entries()].find(([key]) => key.startsWith(`${listingId}:`))?.[1] ??
      null
    );
  }

  async findCandidates() {
    this.candidateCalls += 1;
    if (this.failCandidates) throw new Error("synthetic provider failure");
    return [];
  }

  async upsert(input: {
    listingId: string;
    inputDigest: string;
    sourceUpdatedAt: Date;
    assessment: TrustAssessmentV1;
  }) {
    this.upsertCalls += 1;
    const key = `${input.listingId}:${TRUST_EVALUATION_VERSION}`;
    const current = this.records.get(key);
    const stored = {
      inputDigest: input.inputDigest,
      evaluationVersion: TRUST_EVALUATION_VERSION,
      payload: input.assessment,
      sourceUpdatedAt: input.sourceUpdatedAt,
    };
    if (
      !current ||
      current.sourceUpdatedAt.getTime() <= input.sourceUpdatedAt.getTime()
    ) {
      this.records.set(key, stored);
    }
    return this.records.get(key)!;
  }
}

describe("trust assessment service integration", () => {
  it("keeps one composite-key record across concurrent ingestion attempts", async () => {
    const repository = new MemoryRepository();
    const service = new TrustAssessmentService(repository, SECRET);
    await Promise.all([
      service.evaluateAndPersist(listing()),
      service.evaluateAndPersist(listing()),
    ]);
    expect(repository.records.size).toBe(1);
  });

  it("returns stale when listing content changes after evaluation", async () => {
    const repository = new MemoryRepository();
    const service = new TrustAssessmentService(repository, SECRET);
    await service.evaluateAndPersist(listing());
    const changed = listing({ title: "Changed listing title" });
    const result = await service.getForListing(changed);
    expect(result.status).toBe("stale");
    expect(result.staleReason).toBe("listing_changed");
    expect(
      assessmentInputDigest(listing(), SECRET)
    ).not.toBe(assessmentInputDigest(changed, SECRET));
  });

  it("marks the latest assessment stale when its evaluation version is superseded", async () => {
    const repository = new MemoryRepository();
    const previous = evaluateTrustAssessment(listing(), [], {
      fingerprintSecret: SECRET,
      now: NOW,
    });
    repository.records.set(`${listing().id}:deterministic-previous-version`, {
      inputDigest: assessmentInputDigest(listing(), SECRET),
      evaluationVersion: "deterministic-previous-version",
      payload: previous,
      sourceUpdatedAt: listing().updatedAt,
    });

    const service = new TrustAssessmentService(repository, SECRET);
    const result = await service.getForListing(listing());

    expect(result.status).toBe("stale");
    expect(result.riskBand).toBe("unknown");
    expect(result.staleReason).toBe("evaluation_version_changed");
    expect(repository.upsertCalls).toBe(0);
  });

  it("treats a candidate-provider failure as partial rather than low risk", async () => {
    const repository = new MemoryRepository();
    repository.failCandidates = true;
    const service = new TrustAssessmentService(repository, SECRET);
    const result = await service.evaluateAndPersist(listing());
    expect(result.status).toBe("partial");
    expect(result.riskBand).toBe("unknown");
  });

  it("refreshes an expired partial assessment so transient failures can recover", async () => {
    const repository = new MemoryRepository();
    repository.failCandidates = true;
    let clock = NOW;
    const service = new TrustAssessmentService(repository, SECRET, () => clock);
    const partial = await service.evaluateAndPersist(listing());
    expect(partial.status).toBe("partial");

    repository.failCandidates = false;
    clock = new Date(NOW.getTime() + 25 * 60 * 60 * 1_000);
    const refreshed = await service.getForListing(listing());
    expect(refreshed.status).toBe("evaluated");
    expect(repository.upsertCalls).toBe(2);
  });

  it("does not let an older source snapshot overwrite a newer assessment", async () => {
    const repository = new MemoryRepository();
    const service = new TrustAssessmentService(repository, SECRET, () => NOW);
    const newer = listing({
      title: "New source snapshot",
      updatedAt: new Date(NOW.getTime() + 1_000),
    });
    const older = listing({ title: "Old source snapshot", updatedAt: NOW });
    await service.evaluateAndPersist(newer);
    await service.evaluateAndPersist(older);

    const stored = await repository.findByVersion(listing().id, TRUST_EVALUATION_VERSION);
    expect(stored?.sourceUpdatedAt).toEqual(newer.updatedAt);
    expect(stored?.inputDigest).toBe(assessmentInputDigest(newer, SECRET));
  });

  it("advances a cache-hit revision before rejecting an older changed snapshot", async () => {
    const repository = new MemoryRepository();
    const service = new TrustAssessmentService(repository, SECRET, () => NOW);
    const first = listing({ updatedAt: NOW });
    const newestSameInput = listing({
      updatedAt: new Date(NOW.getTime() + 3_000),
    });
    const middleChangedInput = listing({
      title: "Older changed source snapshot",
      updatedAt: new Date(NOW.getTime() + 2_000),
    });

    await service.evaluateAndPersist(first);
    await service.evaluateAndPersist(newestSameInput);
    await service.evaluateAndPersist(middleChangedInput);

    const stored = await repository.findByVersion(first.id, TRUST_EVALUATION_VERSION);
    expect(stored?.sourceUpdatedAt).toEqual(newestSameInput.updatedAt);
    expect(stored?.inputDigest).toBe(
      assessmentInputDigest(newestSameInput, SECRET)
    );
  });
});

describe("contact-safe assessment identity", () => {
  it("redacts raw contact changes without a secret and keys them when configured", () => {
    const first = listing({ description: "Email first@example.test" });
    const second = listing({ description: "Email second@example.test" });
    expect(assessmentInputDigest(first)).toBe(assessmentInputDigest(second));
    expect(assessmentInputDigest(first, SECRET)).not.toBe(
      assessmentInputDigest(second, SECRET)
    );
  });

  it("changes when the fingerprint secret rotates", () => {
    const anotherSecret = "another-test-secret-with-at-least-32-bytes";
    const withContact = listing({ description: "Email rotate@example.test" });
    expect(assessmentInputDigest(withContact, SECRET)).not.toBe(
      assessmentInputDigest(withContact, anotherSecret)
    );
  });
});
