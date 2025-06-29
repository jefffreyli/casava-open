// backend/src/sources/facebook/integration.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FacebookScraper } from "./scraper.js";
import { Source } from "@prisma/client";
import {
  ListingIntent,
  ListingSource,
  ContactMethod,
} from "../../types/listing.types.js";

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

describe("FacebookScraper Integration", () => {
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
  });

  it("should extract structured data correctly from individual posts", () => {
    // Test the core data extraction functionality directly
    const examplePost = {
      id: "1019568933528036",
      url: "https://www.facebook.com/groups/445924103494838/posts/1019568933528036/",
      text: "Looking for a sublet in Seattle for $1200/month. 1 bedroom, near Capitol Hill. Move in February 1st. Pet friendly apartment preferred.",
      images: [],
      timestamp: "2024-01-15T15:30:00.000Z",
      attachments: [
        {
          downloadable_url:
            "https://scontent-sea1-1.xx.fbcdn.net/v/t39.30808-6/420728749_376673471614858_123456789_n.jpg?_nc_cat=101&ccb=1-7&_nc_sid=5f2048&_nc_ohc=abc123&_nc_ht=scontent-sea1-1.xx&oh=00_AfD456&oe=65C789",
        },
        {
          downloadable_url:
            "https://scontent-sea1-1.xx.fbcdn.net/v/t39.30808-6/420728750_376673471614859_987654321_n.jpg?_nc_cat=102&ccb=1-7&_nc_sid=5f2048&_nc_ohc=def456&_nc_ht=scontent-sea1-1.xx&oh=00_AfE789&oe=65C012",
        },
      ],
    };

    const extractMethod = (scraper as any).extractStructuredDataFromPost;
    const result = extractMethod.call(
      scraper,
      examplePost,
      mockSource.url,
      "test-feed-id"
    );

    expect(result).toBeTruthy();
    expect(result.facebookPostId).toBe("1019568933528036");
    expect(result.price).toBe("$1200");
    expect(result.location).toBe("Capitol Hill");
    expect(result.images).toHaveLength(2);
    expect(result.extractedImageUrls).toHaveLength(2);
    expect(result.extractedImageUrls).toContain(
      "https://scontent-sea1-1.xx.fbcdn.net/v/t39.30808-6/420728749_376673471614858_123456789_n.jpg?_nc_cat=101&ccb=1-7&_nc_sid=5f2048&_nc_ohc=abc123&_nc_ht=scontent-sea1-1.xx&oh=00_AfD456&oe=65C789"
    );
    expect(result.post_url).toBe(
      "https://www.facebook.com/groups/445924103494838/posts/1019568933528036/"
    );

    // Verify that the structured data includes Facebook-specific metadata
    expect(result.jsonDataFromDetail).toMatchObject({
      original_post: examplePost,
      extracted_images_count: 2,
      extracted_price: "$1200",
      extracted_location: "Capitol Hill",
    });
  });

  it("should handle different price formats correctly", () => {
    const testCases = [
      {
        text: "Looking for a place, budget is $1500/month",
        expectedPrice: "$1500",
      },
      {
        text: "Studio available for 800 dollars per month",
        expectedPrice: "$800",
      },
      {
        text: "Price: $2000 includes utilities",
        expectedPrice: "$2000",
      },
      {
        text: "No price mentioned in this post",
        expectedPrice: "",
      },
    ];

    const extractMethod = (scraper as any).extractStructuredDataFromPost;

    testCases.forEach((testCase, index) => {
      const mockPost = {
        id: `test_post_${index}`,
        text: testCase.text,
        timestamp: "2024-01-15T15:30:00.000Z",
      };

      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );
      expect(result.price).toBe(testCase.expectedPrice);
    });
  });

  it("should handle different location formats correctly", () => {
    const testCases = [
      {
        text: "Looking for a place near Amazon campus",
        expectedLocation: "Amazon campus",
      },
      {
        text: "Studio in Capitol Hill area available",
        expectedLocation: "Capitol Hill area available",
      },
      {
        text: "Location: Fremont neighborhood",
        expectedLocation: "Fremont neighborhood",
      },
      {
        text: "No location mentioned",
        expectedLocation: "mentioned",
      },
    ];

    const extractMethod = (scraper as any).extractStructuredDataFromPost;

    testCases.forEach((testCase, index) => {
      const mockPost = {
        id: `test_post_${index}`,
        text: testCase.text,
        timestamp: "2024-01-15T15:30:00.000Z",
      };

      const result = extractMethod.call(
        scraper,
        mockPost,
        mockSource.url,
        "test-feed-id"
      );
      expect(result.location).toBe(testCase.expectedLocation);
    });
  });

  it("should parse JSON data correctly and create structured items", async () => {
    // Test that JSON parsing works and creates the right number of structured items
    const exampleFacebookData = [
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
        attachments: [{ downloadable_url: "https://example.com/studio1.jpg" }],
      },
    ];

    // Mock batchProcessListings to just return what it receives
    const { batchProcessListings } = await import(
      "../../services/processing/processing.service.js"
    );
    const mockBatchProcess = vi.mocked(batchProcessListings);

    // Mock to capture the input and return minimal valid listings
    mockBatchProcess.mockImplementation(async (items) => {
      return items.map((item, index) => ({
        casavaId: `fb-seattle-post${index + 1}`,
        sourceId: item.facebookPostId || `post${index + 1}`,
        title: `Processed ${item.title}`,
        description: item.description || "Processed description",
        price: index === 0 ? "$1200/month" : "$800/month",
        images: item.extractedImageUrls || [],
        postUrl: item.post_url,
        postTime: item.post_time_iso_scraped || new Date().toISOString(),
        intent: ListingIntent.OFFERING,
        source: ListingSource.FACEBOOK,
        isSubleaseListing: true,
        address: {
          street: "Not specified",
          city: "Seattle",
          state: "WA",
          postalCode: 98101,
          country: "USA",
        },
        availableFrom: new Date(),
        availableTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        rooms: 1,
        bathrooms: 1,
        amenities: [],
        contactMethod: ContactMethod.OTHER,
        feedId: "test-feed-id",
      }));
    });

    const processMethod = (scraper as any).processDataDump;
    const result = await processMethod.call(
      scraper,
      JSON.stringify(exampleFacebookData),
      mockSource.url,
      "test-feed-id",
      10
    );

    // Check that the right number of items were processed
    expect(result).toHaveLength(2);

    // Verify that batchProcessListings was called with structured data
    expect(mockBatchProcess).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          facebookPostId: "post1",
          extractedImageUrls: ["https://example.com/apt1.jpg"],
          price: "$1200",
        }),
        expect.objectContaining({
          facebookPostId: "post2",
          extractedImageUrls: ["https://example.com/studio1.jpg"],
          price: "$800",
        }),
      ]),
      2, // reduced concurrency to avoid API rate limits
      "system-cron",
      "test-feed-id",
      "Facebook Group"
    );

    // Verify the processed results
    expect(result[0]).toMatchObject({
      sourceId: "post1",
              price: "$1200/month",
      images: ["https://example.com/apt1.jpg"],
    });

    expect(result[1]).toMatchObject({
      sourceId: "post2",
      price: "$800/month",
      images: ["https://example.com/studio1.jpg"],
    });
  });

  it("should handle complex attachments array with multiple image URLs", () => {
    const complexPost = {
      id: "complex_post",
      text: "Beautiful 2BR apartment with great views!",
      timestamp: "2024-01-15T15:30:00.000Z",
      images: ["https://example.com/duplicate.jpg"], // This should be deduplicated
      attachments: [
        { downloadable_url: "https://example.com/image1.jpg" },
        { downloadable_url: "https://example.com/image2.jpg" },
        { downloadable_url: "https://example.com/duplicate.jpg" }, // Duplicate
        { image_url: "https://example.com/image3.jpg" }, // Different field name
        { src: "https://example.com/image4.jpg" }, // Another field name
        { url: "https://example.com/image5.jpg" }, // URL that matches image pattern
        { url: "https://example.com/not-an-image.pdf" }, // Should be ignored
        { downloadable_url: "data:image/jpeg;base64,abc123" }, // Data URL should be included
      ],
    };

    const extractMethod = (scraper as any).extractStructuredDataFromPost;
    const result = extractMethod.call(
      scraper,
      complexPost,
      mockSource.url,
      "test-feed-id"
    );

    expect(result.images).toHaveLength(7); // Should include all valid images and filter out PDF
    expect(result.extractedImageUrls).toContain(
      "https://example.com/image1.jpg"
    );
    expect(result.extractedImageUrls).toContain(
      "https://example.com/image2.jpg"
    );
    expect(result.extractedImageUrls).toContain(
      "https://example.com/duplicate.jpg"
    );
    expect(result.extractedImageUrls).toContain(
      "https://example.com/image3.jpg"
    );
    expect(result.extractedImageUrls).toContain(
      "https://example.com/image4.jpg"
    );
    expect(result.extractedImageUrls).toContain(
      "data:image/jpeg;base64,abc123"
    );

    // Should not contain the PDF and should properly deduplicate
    expect(result.extractedImageUrls).not.toContain(
      "https://example.com/not-an-image.pdf"
    );
    expect(
      result.extractedImageUrls.filter(
        (url: string) => url === "https://example.com/duplicate.jpg"
      )
    ).toHaveLength(1);
  });

  it("should fallback to LLM text processing for invalid JSON", async () => {
    const invalidJsonData = "This is not valid JSON - some random text data";

    const { batchProcessListings } = await import(
      "../../services/processing/processing.service.js"
    );
    const mockBatchProcess = vi.mocked(batchProcessListings);

    // Mock for fallback text processing
    mockBatchProcess.mockResolvedValueOnce([]);

    const processMethod = (scraper as any).processDataDump;
    await processMethod.call(
      scraper,
      invalidJsonData,
      mockSource.url,
      "test-feed-id",
      10
    );

    // Should call batchProcessListings with rawFacebookDump for text processing
    expect(mockBatchProcess).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          rawFacebookDump: invalidJsonData,
          sourceType: "facebook",
        }),
      ]),
      1, // Lower concurrency for text processing
      "system-cron",
      "test-feed-id",
      "Facebook Group"
    );
  });
});
