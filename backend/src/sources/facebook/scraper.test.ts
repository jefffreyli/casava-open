// backend/src/sources/facebook/scraper.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FacebookScraper } from "./scraper.js";
import { Source } from "@prisma/client";
import { StandardizedListing } from "../../types/listing.types.js";
import logger from "../../utils/logger.js";

// Mock the dependencies
vi.mock("../../services/processing.service.js", () => ({
  batchProcessListings: vi.fn(),
}));

vi.mock("../../utils/logger.js", () => ({
  default: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

// Mock fetch globally
global.fetch = vi.fn();

describe("FacebookScraper", () => {
  let scraper: FacebookScraper;
  let mockSource: Source;

  beforeEach(() => {
    vi.clearAllMocks();
    scraper = new FacebookScraper();
    mockSource = {
      id: "test-source-id",
      type: "facebook",
      name: "Test Facebook Group",
      url: "https://www.facebook.com/groups/testgroup",
      groupId: null,
      maxPosts: 15,
      city: "Seattle",
      lastScrape: null,
      config: null,
    };

    // Set environment variables
    process.env.FB_API_KEY = "test-api-key";
    process.env.BRIGHTDATA_FACEBOOK_DATASET_ID = "test-dataset-id";
  });

  describe("extractStructuredDataFromPost", () => {
    it("should extract images from attachments array", () => {
      const mockPost = {
        id: "123456789",
        text: "Beautiful 2BR apartment for rent near UW campus. $1800/month",
        timestamp: "2024-01-20T10:00:00Z",
        attachments: [
          { downloadable_url: "https://example.com/image1.jpg" },
          { downloadable_url: "https://example.com/image2.jpg" },
          { image_url: "https://example.com/image3.jpg" },
        ],
      };

      // Access private method through prototype
      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result).toBeTruthy();
      expect(result.images).toHaveLength(3);
      expect(result.images).toContain("https://example.com/image1.jpg");
      expect(result.images).toContain("https://example.com/image2.jpg");
      expect(result.images).toContain("https://example.com/image3.jpg");
      expect(result.extractedImageUrls).toEqual(result.images);
    });

    it("should extract price from text", () => {
      const mockPost = {
        id: "123456789",
        text: "Cozy studio available! $950/month includes utilities",
        timestamp: "2024-01-20T10:00:00Z",
      };

      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result.price).toBe("$950");
      expect(result.jsonDataFromDetail.extracted_price).toBe("$950");
    });

    it("should extract location hints from text", () => {
      const mockPost = {
        id: "123456789",
        text: "Room for rent near Amazon campus in South Lake Union area",
        timestamp: "2024-01-20T10:00:00Z",
      };

      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result.location).toBe("Amazon campus in South Lake Union area");
      expect(result.jsonDataFromDetail.extracted_location).toBe(
        "Amazon campus in South Lake Union area"
      );
    });

    it("should handle posts without images", () => {
      const mockPost = {
        id: "123456789",
        text: "Looking for roommate to share 2BR apartment",
        timestamp: "2024-01-20T10:00:00Z",
      };

      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result.images).toEqual([]);
      expect(result.extractedImageUrls).toEqual([]);
    });

    it("should generate proper post URL", () => {
      const mockPost = {
        id: "123456789",
        text: "Test post",
        timestamp: "2024-01-20T10:00:00Z",
      };

      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result.post_url).toBe(
        "https://www.facebook.com/groups/testgroup/posts/123456789"
      );
    });

    it("should handle malformed post data gracefully", () => {
      const mockPost = null;

      const extractMethod = (scraper as any).extractStructuredDataFromPost;
      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );

      expect(result).toBeNull();
    });
  });

  describe("processDataDump", () => {
    it("should process structured JSON array correctly", async () => {
      const mockData = [
        {
          id: "post1",
          text: "1BR apartment $1200/mo near downtown",
          timestamp: "2024-01-20T10:00:00Z",
          attachments: [{ downloadable_url: "https://example.com/apt1.jpg" }],
        },
        {
          id: "post2",
          text: "Studio for rent $800 in Capitol Hill",
          timestamp: "2024-01-20T11:00:00Z",
          attachments: [
            { downloadable_url: "https://example.com/studio1.jpg" },
          ],
        },
      ];

      const { batchProcessListings } = await import(
        "../../services/processing/processing.service.js"
      );
      const mockBatchProcess = vi.mocked(batchProcessListings);

      mockBatchProcess.mockResolvedValueOnce([
        {
          casavaId: "fb-seattle-post1",
          sourceId: "post1",
          title: "1BR Downtown Apartment",
          description: "One bedroom apartment near downtown",
          price: "$1200/month",
          images: ["https://example.com/apt1.jpg"],
          postUrl: "https://www.facebook.com/groups/testgroup/posts/post1",
        } as StandardizedListing,
        {
          casavaId: "fb-seattle-post2",
          sourceId: "post2",
          title: "Capitol Hill Studio",
          description: "Studio apartment in Capitol Hill",
          price: "$800/month",
          images: ["https://example.com/studio1.jpg"],
          postUrl: "https://www.facebook.com/groups/testgroup/posts/post2",
        } as StandardizedListing,
      ]);

      const processMethod = (scraper as any).processDataDump;
      const result = await processMethod.call(
        scraper,
        JSON.stringify(mockData),
        mockSource.url,
        "test-feed-id",
        10
      );

      expect(result).toHaveLength(2);
      expect(mockBatchProcess).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            images: ["https://example.com/apt1.jpg"],
            extractedImageUrls: ["https://example.com/apt1.jpg"],
            price: "$1200",
            facebookPostId: "post1",
          }),
          expect.objectContaining({
            images: ["https://example.com/studio1.jpg"],
            extractedImageUrls: ["https://example.com/studio1.jpg"],
            price: "$800",
            facebookPostId: "post2",
          }),
        ]),
        2,
        "system-cron",
        "test-feed-id",
        "Facebook Group"
      );
    });

    it("should fall back to LLM text processing for non-JSON data", async () => {
      const mockTextDump = "This is not valid JSON - some random text data";

      const { batchProcessListings } = await import(
        "../../services/processing/processing.service.js"
      );
      const mockBatchProcess = vi.mocked(batchProcessListings);

      mockBatchProcess.mockResolvedValueOnce([]);

      const processMethod = (scraper as any).processDataDump;
      const result = await processMethod.call(
        scraper,
        mockTextDump,
        mockSource.url,
        "test-feed-id",
        10
      );

      // Should call batchProcessListings with rawFacebookDump for text processing
      expect(mockBatchProcess).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            rawFacebookDump: mockTextDump,
            sourceType: "facebook",
          }),
        ]),
        1,
        "system-cron",
        "test-feed-id",
        "Facebook Group"
      );
    });

    it("should respect maxPostsToFetch limit", async () => {
      const mockData = Array(20)
        .fill(null)
        .map((_, i) => ({
          id: `post${i}`,
          text: `Post ${i}`,
          timestamp: "2024-01-20T10:00:00Z",
        }));

      const { batchProcessListings } = await import(
        "../../services/processing/processing.service.js"
      );
      const mockBatchProcess = vi.mocked(batchProcessListings);
      mockBatchProcess.mockResolvedValueOnce([]);

      const processMethod = (scraper as any).processDataDump;
      await processMethod.call(
        scraper,
        JSON.stringify(mockData),
        mockSource.url,
        "test-feed-id",
        5 // maxPostsToFetch
      );

      // Should only process 5 posts
      expect(mockBatchProcess).toHaveBeenCalledWith(
        expect.arrayContaining(Array(5).fill(expect.any(Object))),
        expect.any(Number),
        expect.any(String),
        expect.any(String),
        expect.any(String)
      );
    });
  });

  describe("getLatestItems", () => {
    it("should handle BrightData API workflow", async () => {
      // Mock the internal method to avoid actual API calls
      const mockProcessedListings = [
        {
          casavaId: "fb-seattle-post1",
          sourceId: "post1",
          title: "Nice Apartment",
          price: "$1500/month",
          images: ["https://example.com/image1.jpg"],
          postUrl: "https://www.facebook.com/groups/testgroup/posts/post1",
        } as StandardizedListing,
      ];

      // Mock the scrapeFacebookGroupViaBrightData method to return structured data
      const mockScrapeMethod = vi.spyOn(
        scraper as any,
        "scrapeFacebookGroupViaBrightData"
      );
      mockScrapeMethod.mockResolvedValueOnce(mockProcessedListings);

      const result = await scraper.getLatestItems(mockSource, 10);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: "post1",
        url: expect.stringContaining("post1"),
        title: "Nice Apartment",
        price: "1500",
        images: ["https://example.com/image1.jpg"],
      });

      expect(mockScrapeMethod).toHaveBeenCalledWith(
        mockSource.url,
        mockSource.id,
        10
      );
    });
  });

  describe("validateFacebookListingsData", () => {
    it("should validate listings and add missing URLs", () => {
      const mockListings = [
        {
          sourceId: "post1",
          title: "Valid listing",
          postUrl: "",
        },
        {
          sourceId: "",
          title: "Missing sourceId",
          postUrl: "https://facebook.com/posts/123",
        },
        {
          sourceId: "post3",
          title: "",
          postUrl: "https://facebook.com/posts/456",
        },
      ] as StandardizedListing[];

      const validateMethod = (scraper as any).validateFacebookListingsData;
      const result = validateMethod.call(
        scraper,
        mockListings,
        mockSource.url,
        "test-feed-id"
      );

      // Should return 2 valid listings (3rd has no title)
      expect(result).toHaveLength(2);

      // First listing should have postUrl generated
      expect(result[0].postUrl).toBe(
        "https://www.facebook.com/groups/testgroup#post-post1"
      );

      // Second listing should use postUrl as sourceId
      expect(result[1].sourceId).toBe("https://facebook.com/posts/123");
    });
  });
});
