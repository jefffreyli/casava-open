import { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import {
  createTrustAssessmentHandler,
  listingController,
} from "../src/controllers/listing.controller.js";
import { listingService } from "../src/services/listing.service.js";
import { evaluateTrustAssessment } from "../src/services/trust-assessment.service.js";

const listing = {
  id: "authorized-listing",
  title: "Test listing",
  description: "Available to view.",
  addressStreet: "123 Test Street",
  addressCity: "Toronto",
  addressPostalCode: 10001,
  price: "$1000",
  rooms: 1,
  images: [],
  createdAt: new Date("2026-09-01T00:00:00.000Z"),
  updatedAt: new Date("2026-09-01T00:00:00.000Z"),
};

describe("trust assessment endpoint handler", () => {
  it("authorizes through listing access and returns the versioned public schema", async () => {
    const assessment = evaluateTrustAssessment(listing, [], {
      fingerprintSecret: "test-only-secret-with-at-least-32-bytes",
      now: new Date("2026-09-01T00:00:00.000Z"),
    });
    const findListing = vi.fn().mockResolvedValue(listing);
    const getAssessment = vi.fn().mockResolvedValue(assessment);
    const json = vi.fn();
    const set = vi.fn();
    const next = vi.fn();
    const handler = createTrustAssessmentHandler({ findListing, getAssessment });

    await handler(
      { params: { id: listing.id }, user: { id: "user-1" } } as unknown as Request,
      { json, set } as unknown as Response,
      next
    );

    expect(findListing).toHaveBeenCalledWith(listing.id, "user-1");
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        schemaVersion: "1.0",
        evaluationVersion: expect.any(String),
        status: "evaluated",
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an unauthenticated request before listing lookup", async () => {
    const findListing = vi.fn();
    const getAssessment = vi.fn();
    const next = vi.fn();
    const handler = createTrustAssessmentHandler({ findListing, getAssessment });

    await handler(
      { params: { id: listing.id } } as unknown as Request,
      {} as Response,
      next
    );

    expect(findListing).not.toHaveBeenCalled();
    expect(getAssessment).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining("not authenticated") })
    );
  });

  it("preserves existing authorized listing retrieval", async () => {
    const findById = vi
      .spyOn(listingService, "findById")
      .mockResolvedValue(listing as never);
    const json = vi.fn();
    const next = vi.fn();

    try {
      await listingController.queryListingById(
        { params: { id: listing.id }, user: { id: "user-1" } } as unknown as Request,
        { json } as unknown as Response,
        next
      );

      expect(findById).toHaveBeenCalledWith(listing.id, "user-1");
      expect(json).toHaveBeenCalledWith(listing);
      expect(next).not.toHaveBeenCalled();
    } finally {
      findById.mockRestore();
    }
  });
});
