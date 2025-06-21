// backend/src/sources/facebook/scraper.ts
import { Source, ListingSource } from "@prisma/client";
import {
  IScraper,
  RawItem,
  DetailedItem,
  StandardizedListingInput,
} from "../IScraper.js";
import { StandardizedListing } from "../../types/listing.types.js";
import { batchProcessListings } from "../../services/processing.service.js";
import logger from "../../utils/logger.js";
import dotenv from "dotenv";

dotenv.config();

const FB_API_KEY = process.env.FB_API_KEY;
const BRIGHTDATA_FACEBOOK_DATASET_ID =
  process.env.BRIGHTDATA_FACEBOOK_DATASET_ID;
const BRIGHTDATA_API_BASE_URL = "https://api.brightdata.com/datasets/v3";

// Constants for Bright Data polling
const FB_SNAPSHOT_POLLING_INTERVAL_MS =
  parseInt(process.env.FB_SNAPSHOT_POLLING_INTERVAL_MS || "10000", 10) || 10000; // Reduced from 30s to 10s
const FB_MAX_POLLING_ATTEMPTS =
  parseInt(process.env.FB_MAX_POLLING_ATTEMPTS || "60", 10) || 60; // Increased attempts to compensate for shorter interval

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class FacebookScraper implements IScraper {
  async getLatestItems(source: Source, maxItems?: number): Promise<RawItem[]> {
    // For Facebook, we use the BrightData API which returns processed data
    // So we'll implement this differently - we'll get the full data here
    // and return synthetic RawItems that point to the processed data

    const processedListings = await this.scrapeFacebookGroupViaBrightData(
      source.url,
      source.id,
      maxItems || 15
    );

    // Convert processed listings to RawItems
    const rawItems: RawItem[] = processedListings.map((listing, index) => ({
      id: listing.sourceId || `fb_post_${index}`,
      url: listing.postUrl || `${source.url}#post-${index}`,
      title: listing.title || "Facebook Post",
      price:
        typeof listing.price === "number"
          ? listing.price.toString()
          : listing.price
          ? String(listing.price)
          : "",
      location: listing.address?.city || "",
      postTime: listing.postTime || new Date().toISOString(),
      images: listing.images || [],
    }));

    return rawItems;
  }

  async getItemDetails(
    rawItem: RawItem,
    feedIdForLogging: string
  ): Promise<DetailedItem> {
    // For Facebook, the details are already processed by the BrightData API
    // This method is mostly a pass-through since we get rich data from getLatestItems
    return {
      post_url: rawItem.url,
      rawHtml: `<div>Facebook post: ${rawItem.title}</div>`,
      rawText: rawItem.title || "Facebook post",
      images: rawItem.images || [],
      jsonData: {
        title: rawItem.title,
        price: rawItem.price,
        location: rawItem.location,
        postTime: rawItem.postTime,
      },
      scrapedSuccessfully: true,
      extractedPostTime: rawItem.postTime,
      extractedPostTimeText: rawItem.postTime
        ? `posted: ${rawItem.postTime}`
        : undefined,
    };
  }

  private async scrapeFacebookGroupViaBrightData(
    groupUrl: string,
    feedIdForLogging: string,
    maxPostsToFetch: number = 15
  ): Promise<StandardizedListing[]> {
    logger.info(
      `[FacebookScraper] Fetching posts from: ${groupUrl} via Bright Data API. Max posts to process: ${maxPostsToFetch}`
    );

    if (!FB_API_KEY) {
      logger.error(`[FacebookScraper] FB_API_KEY is not configured.`);
      throw new Error("Facebook API key not configured.");
    }
    if (!BRIGHTDATA_FACEBOOK_DATASET_ID) {
      logger.error(
        `[FacebookScraper] BRIGHTDATA_FACEBOOK_DATASET_ID is not configured.`
      );
      throw new Error("Bright Data Facebook Dataset ID not configured.");
    }

    const payloadItem: { url: string; num_of_posts?: number } = {
      url: groupUrl,
    };
    if (maxPostsToFetch > 0) {
      payloadItem.num_of_posts = maxPostsToFetch;
    }
    const payload = [payloadItem];
    const triggerUrl = `${BRIGHTDATA_API_BASE_URL}/trigger?dataset_id=${BRIGHTDATA_FACEBOOK_DATASET_ID}&include_errors=true`;

    logger.info(
      `[FacebookScraper] Triggering Bright Data dataset: ${BRIGHTDATA_FACEBOOK_DATASET_ID} for URL: ${groupUrl} with payload: ${JSON.stringify(
        payload
      )}`
    );

    let snapshotId: string | null = null;

    try {
      const triggerResponse = await fetch(triggerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${FB_API_KEY}`,
        },
        body: JSON.stringify(payload),
      });

      let triggerResponseText = "";
      if (!triggerResponse.ok) {
        try {
          triggerResponseText = await triggerResponse.text();
        } catch (e) {
          logger.warn(
            `[FacebookScraper] Could not read error body from trigger response. Status: ${triggerResponse.status}`
          );
          triggerResponseText = `Failed to read error body. Status: ${triggerResponse.status}`;
        }
        logger.error(
          `[FacebookScraper] Bright Data API trigger error for ${groupUrl}. Status: ${triggerResponse.status}. Endpoint: ${triggerUrl}. Body: ${triggerResponseText}`
        );
        throw new Error(
          `Bright Data API trigger request failed with status ${triggerResponse.status}: ${triggerResponseText}`
        );
      }

      triggerResponseText = await triggerResponse.text();
      let triggerData;
      try {
        triggerData = JSON.parse(triggerResponseText);
        snapshotId = triggerData.snapshot_id || triggerData.delivery_id;
      } catch (e) {
        logger.warn(
          `[FacebookScraper] Could not parse Bright Data trigger response text as JSON. Text: ${triggerResponseText.substring(
            0,
            500
          )} Trying to extract snapshot_id manually.`
        );
        const idMatch = triggerResponseText.match(
          /"(?:snapshot_id|delivery_id)":"([^"]+)"/
        );
        if (idMatch && idMatch[1]) {
          snapshotId = idMatch[1];
        } else {
          logger.error(
            `[FacebookScraper] Bright Data trigger response text not JSON and snapshot_id/delivery_id not found. Response: ${triggerResponseText.substring(
              0,
              1000
            )}`
          );
          throw new Error(
            "Bright Data trigger failed to return a job identifier from text response."
          );
        }
      }

      if (!snapshotId) {
        logger.error(
          `[FacebookScraper] Snapshot/Delivery ID still null after parsing/regex attempts. Trigger Data (if parsed): ${JSON.stringify(
            triggerData
          )}`
        );
        throw new Error(
          "Bright Data trigger failed to provide a usable job identifier (snapshot_id/delivery_id)."
        );
      }

      logger.info(
        `[FacebookScraper] Bright Data job triggered successfully. Snapshot/Delivery ID: ${snapshotId}. Polling for completion...`
      );

      let attempts = 0;
      while (attempts < FB_MAX_POLLING_ATTEMPTS) {
        attempts++;
        await delay(FB_SNAPSHOT_POLLING_INTERVAL_MS);

        const statusUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshotId}`;
        logger.debug(
          `[FacebookScraper] Polling snapshot status (Attempt ${attempts}/${FB_MAX_POLLING_ATTEMPTS}): ${statusUrl}`
        );

        const statusResponse = await fetch(statusUrl, {
          headers: { Authorization: `Bearer ${FB_API_KEY}` },
        });

        let statusResponseText = "";
        if (!statusResponse.ok) {
          try {
            statusResponseText = await statusResponse.text();
          } catch (e) {
            logger.warn(
              `[FacebookScraper] Could not read error body from status response. Status: ${statusResponse.status}, SnapshotID: ${snapshotId}`
            );
            statusResponseText = `Failed to read error body. Status: ${statusResponse.status}`;
          }

          // Handle 202 Accepted as a valid "in progress" status
          if (statusResponse.status === 202) {
            logger.info(
              `[FacebookScraper] Snapshot ${snapshotId} is still processing (202 Accepted). Continuing to poll.`
            );
            continue;
          }

          logger.warn(
            `[FacebookScraper] Error polling snapshot ${snapshotId} status. Status: ${statusResponse.status}. URL: ${statusUrl}. Body: ${statusResponseText}. Continuing polling.`
          );
          continue;
        }

        statusResponseText = await statusResponse.text();
        let statusData;
        try {
          statusData = JSON.parse(statusResponseText);
        } catch (e) {
          // If JSON parsing fails, this might be the actual data dump
          logger.info(
            `[FacebookScraper] JSON parsing failed for snapshot ${snapshotId}. Error: ${
              (e as Error).message
            }. Response length: ${
              statusResponseText.length
            } bytes. Interpreting as direct data dump.`
          );

          // Process the direct data dump
          return await this.processDataDump(
            statusResponseText,
            groupUrl,
            feedIdForLogging,
            maxPostsToFetch
          );
        }

        logger.debug(
          `[FacebookScraper] Snapshot ${snapshotId} status: ${
            statusData.status
          }, Details: ${JSON.stringify(statusData).substring(0, 300)}...`
        );

        // Check for ready status
        if (
          statusData.status === "ready" ||
          statusData.status === "completed" ||
          statusData.status === "done"
        ) {
          logger.info(
            `[FacebookScraper] Snapshot ${snapshotId} is ready. Downloading data...`
          );

          // Download the data
          const downloadUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshotId}/?format=json`;
          const downloadResponse = await fetch(downloadUrl, {
            headers: { Authorization: `Bearer ${FB_API_KEY}` },
          });

          if (!downloadResponse.ok) {
            const errorText = await downloadResponse.text();
            logger.error(
              `[FacebookScraper] Failed to download snapshot ${snapshotId}. Status: ${downloadResponse.status}. Error: ${errorText}`
            );
            throw new Error(
              `Failed to download snapshot data: ${downloadResponse.status} ${errorText}`
            );
          }

          const downloadedResponseText = await downloadResponse.text();
          logger.info(
            `[FacebookScraper] Received raw text response from Bright Data download for snapshot ${snapshotId} (${downloadedResponseText.length} bytes)`
          );

          return await this.processDataDump(
            downloadedResponseText,
            groupUrl,
            feedIdForLogging,
            maxPostsToFetch
          );
        }
        // Handle failure states
        else if (
          statusData.status === "failed" ||
          statusData.status === "error"
        ) {
          const errorDetails = JSON.stringify(
            statusData.error_details || statusData.errors || statusData
          );
          logger.error(
            `[FacebookScraper] Snapshot ${snapshotId} collection failed or errored. Status: ${statusData.status}. Details: ${errorDetails}`
          );
          throw new Error(
            `Bright Data snapshot collection failed with status: ${statusData.status}. Details: ${errorDetails}`
          );
        }
        // Handle in-progress states
        else if (
          statusData.status === "running" ||
          statusData.status === "building"
        ) {
          logger.info(
            `[FacebookScraper] Snapshot ${snapshotId} is still processing (${statusData.status}). Continuing to poll.`
          );
        }
        // Unknown status
        else {
          logger.warn(
            `[FacebookScraper] Unknown status ${statusData.status} for snapshot ${snapshotId}. Continuing to poll.`
          );
        }
      }

      logger.error(
        `[FacebookScraper] Snapshot ${snapshotId} did not become ready after ${FB_MAX_POLLING_ATTEMPTS} attempts.`
      );
      throw new Error("Bright Data snapshot collection timed out.");
    } catch (error) {
      logger.error(
        `[FacebookScraper] Error in Bright Data Facebook scraping process for ${groupUrl} (Snapshot/Delivery ID: ${
          snapshotId || "N/A"
        }): ${(error as Error).message}`,
        { stack: (error as Error).stack, errorCause: (error as Error).cause }
      );
      throw error;
    }
    return [];
  }

  private async processDataDump(
    dataDump: string,
    groupUrl: string,
    feedIdForLogging: string,
    maxPostsToFetch: number
  ): Promise<StandardizedListing[]> {
    logger.info(
      `[FacebookScraper] Processing Facebook data dump (${dataDump.length} bytes) for group: ${groupUrl}`
    );

    let parsedData: any[];
    try {
      // Try to parse the data dump as JSON
      parsedData = JSON.parse(dataDump);
      if (!Array.isArray(parsedData)) {
        // If it's not an array, wrap it in an array
        parsedData = [parsedData];
      }
    } catch (error) {
      logger.warn(
        `[FacebookScraper] Failed to parse Facebook data as JSON: ${
          (error as Error).message
        }. Attempting to repair JSON...`
      );

      // Try to repair the JSON by fixing common issues
      const repairedData = this.attemptJsonRepair(dataDump);
      if (repairedData) {
        try {
          parsedData = JSON.parse(repairedData);
          if (!Array.isArray(parsedData)) {
            parsedData = [parsedData];
          }
          logger.info(
            `[FacebookScraper] Successfully repaired and parsed JSON data with ${parsedData.length} items`
          );
        } catch (repairError) {
          logger.error(
            `[FacebookScraper] JSON repair failed: ${
              (repairError as Error).message
            }. Falling back to LLM text processing.`
          );
          return this.fallbackToLLMProcessing(
            dataDump,
            groupUrl,
            feedIdForLogging,
            maxPostsToFetch
          );
        }
      } else {
        logger.error(
          `[FacebookScraper] JSON repair was unsuccessful. Falling back to LLM text processing.`
        );
        return this.fallbackToLLMProcessing(
          dataDump,
          groupUrl,
          feedIdForLogging,
          maxPostsToFetch
        );
      }
    }

    logger.info(
      `[FacebookScraper] Successfully parsed ${parsedData.length} Facebook posts from JSON data`
    );

    // Process the structured JSON data directly
    const structuredListings: any[] = [];
    const postsToProcess = parsedData.slice(
      0,
      maxPostsToFetch > 0 ? maxPostsToFetch : undefined
    );

    for (const post of postsToProcess) {
      try {
        const structuredItem = this.extractStructuredDataFromPost(
          post,
          groupUrl,
          feedIdForLogging
        );
        if (structuredItem) {
          structuredListings.push(structuredItem);
        }
      } catch (error) {
        logger.error(
          `[FacebookScraper] Error processing Facebook post: ${
            (error as Error).message
          }`,
          { post: JSON.stringify(post).substring(0, 200) }
        );
      }
    }

    if (structuredListings.length === 0) {
      logger.warn(
        `[FacebookScraper] No valid structured listings extracted from ${postsToProcess.length} Facebook posts`
      );
      return [];
    }

    logger.info(
      `[FacebookScraper] Extracted ${structuredListings.length} structured listings from Facebook posts. Processing with LLM for final standardization.`
    );

    // Process the structured items with LLM for final standardization and validation
    const processedListings: StandardizedListing[] = await batchProcessListings(
      structuredListings,
      2, // reduced concurrency to avoid API rate limits
      "system-cron",
      feedIdForLogging,
      "Facebook Group"
    );

    // Final data validation before return
    const validatedListings = this.validateFacebookListingsData(
      processedListings,
      groupUrl,
      feedIdForLogging
    );

    logger.info(
      `[FacebookScraper] Processed ${structuredListings.length} structured Facebook items via LLM. ${validatedListings.length} validated listings ready.`
    );
    return validatedListings;
  }

  private extractStructuredDataFromPost(
    post: any,
    groupUrl: string,
    feedIdForLogging: string
  ): any | null {
    if (!post || typeof post !== "object") {
      logger.warn(`[FacebookScraper] Invalid post object: ${typeof post}`);
      return null;
    }

    // Extract basic post information
    const postId =
      post.id ||
      post.post_id ||
      `fb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const postUrl = post.url || post.post_url || `${groupUrl}/posts/${postId}`;
    const text = post.text || post.message || post.content || "";
    const timestamp =
      post.timestamp ||
      post.created_time ||
      post.date ||
      new Date().toISOString();

    // Extract images from attachments array
    const images: string[] = [];
    if (post.attachments && Array.isArray(post.attachments)) {
      for (const attachment of post.attachments) {
        if (attachment.downloadable_url) {
          images.push(attachment.downloadable_url);
        }
        // Also check for other possible image URL fields
        if (attachment.image_url) images.push(attachment.image_url);
        if (attachment.src) images.push(attachment.src);
        if (
          attachment.url &&
          attachment.url.match(/\.(jpg|jpeg|png|gif|webp)($|\?)/i)
        ) {
          images.push(attachment.url);
        }
      }
    }

    // Also check for direct image fields
    if (post.images && Array.isArray(post.images)) {
      images.push(...post.images);
    }
    if (post.image_urls && Array.isArray(post.image_urls)) {
      images.push(...post.image_urls);
    }

    // Remove duplicates and filter valid URLs
    const uniqueImages = [...new Set(images)].filter(
      (img) =>
        img &&
        typeof img === "string" &&
        (img.startsWith("http") || img.startsWith("data:image"))
    );

    // Extract price information from text
    let extractedPrice = "";
    const pricePatterns = [
      /\$\s*([\d,]+(?:\.\d{2})?)(?:\s*\/\s*mo(?:nth)?)?/i,
      /([\d,]+(?:\.\d{2})?)\s*dollars?/i,
      /price[:\s]*\$?\s*([\d,]+(?:\.\d{2})?)/i,
    ];

    for (const pattern of pricePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        extractedPrice = `$${match[1]}`;
        break;
      }
    }

    // Extract location hints from text
    let locationHint = "";
    const locationPatterns = [
      /(?:near|close to|in)\s+([A-Za-z\s]+)(?:,|\.|$)/i,
      /([A-Za-z\s]+)\s+area/i,
      /location[:\s]*([A-Za-z\s,]+)/i,
    ];

    for (const pattern of locationPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        locationHint = match[1].trim();
        break;
      }
    }

    // Create a structured item for LLM processing
    const structuredItem = {
      id: postId,
      url: postUrl,
      post_url: postUrl,
      title:
        text.split("\n")[0].substring(0, 100) +
        (text.length > 100 ? "..." : ""), // First line as title
      description: text,
      price: extractedPrice,
      location: locationHint,
      images: uniqueImages,
      post_time_iso_scraped: timestamp,
      post_time_text_scraped: `posted: ${timestamp}`,
      jsonDataFromDetail: {
        original_post: post,
        extracted_images_count: uniqueImages.length,
        extracted_price: extractedPrice,
        extracted_location: locationHint,
      },
      scrapedSuccessfully: true,
      feedIdForProcessing: feedIdForLogging,
      userIdForProcessing: null,
      sourceCityNameForProcessing: "Facebook Group",
      // Add Facebook-specific metadata
      facebookPostId: postId,
      facebookGroupUrl: groupUrl,
      extractedImageUrls: uniqueImages, // CRITICAL: Ensure images are available for LLM
    };

    logger.debug(
      `[FacebookScraper] Extracted structured data for post ${postId}: ${uniqueImages.length} images, price: "${extractedPrice}", location: "${locationHint}"`
    );

    return structuredItem;
  }

  private async fallbackToLLMProcessing(
    dataDump: string,
    groupUrl: string,
    feedIdForLogging: string,
    maxPostsToFetch: number
  ): Promise<StandardizedListing[]> {
    logger.info(
      `[FacebookScraper] Using fallback LLM text processing for Facebook data dump`
    );

    const itemsToProcessWithLLM = [
      {
        rawFacebookDump: dataDump,
        feedIdForProcessing: feedIdForLogging,
        userIdForProcessing: null,
        sourceCityNameForProcessing: "Facebook Group",
        sourceUrl: groupUrl,
        maxPostsToExtract: maxPostsToFetch,
        sourceType: ListingSource.facebook,
      },
    ];

    const processedListings: StandardizedListing[] = await batchProcessListings(
      itemsToProcessWithLLM,
      1,
      "system-cron",
      feedIdForLogging,
      "Facebook Group"
    );

    const validatedListings = this.validateFacebookListingsData(
      processedListings,
      groupUrl,
      feedIdForLogging
    );

    logger.info(
      `[FacebookScraper] Fallback LLM processing completed. ${validatedListings.length} validated listings.`
    );
    return validatedListings;
  }

  private attemptJsonRepair(dataDump: string): string | null {
    logger.info(`[FacebookScraper] Attempting to repair malformed JSON data`);

    try {
      // Common JSON repair strategies
      let repairedData = dataDump;

      // 1. Remove leading/trailing whitespace and non-JSON content
      repairedData = repairedData.trim();

      // 2. Try to find and extract valid JSON from the response
      // Look for array or object patterns
      const jsonArrayMatch = repairedData.match(/\[[\s\S]*\]/);
      const jsonObjectMatch = repairedData.match(/\{[\s\S]*\}/);

      if (jsonArrayMatch) {
        repairedData = jsonArrayMatch[0];
        logger.debug(
          `[FacebookScraper] Found JSON array pattern of length ${repairedData.length}`
        );
      } else if (jsonObjectMatch) {
        repairedData = jsonObjectMatch[0];
        logger.debug(
          `[FacebookScraper] Found JSON object pattern of length ${repairedData.length}`
        );
      }

      // 3. Fix common JSON syntax issues
      // Remove trailing commas before closing brackets/braces
      repairedData = repairedData.replace(/,(\s*[\]\}])/g, "$1");

      // 4. Try to handle unescaped quotes in strings (basic attempt)
      // This is tricky and may not work in all cases
      repairedData = repairedData.replace(
        /"([^"\\]*(\\.[^"\\]*)*)",(\s*")/g,
        '"$1",$3'
      );

      // 5. Basic validation attempt
      JSON.parse(repairedData);

      logger.info(
        `[FacebookScraper] Successfully repaired JSON data (original: ${dataDump.length} bytes, repaired: ${repairedData.length} bytes)`
      );
      return repairedData;
    } catch (error) {
      logger.warn(
        `[FacebookScraper] JSON repair attempt failed: ${
          (error as Error).message
        }`
      );

      // Final attempt: try to extract individual JSON objects/arrays line by line
      try {
        const lines = dataDump.split("\n").filter((line) => line.trim());
        const validJsonObjects = [];

        for (const line of lines) {
          try {
            const parsed = JSON.parse(line.trim());
            validJsonObjects.push(parsed);
          } catch (e) {
            // Skip invalid lines
          }
        }

        if (validJsonObjects.length > 0) {
          const repairedJson = JSON.stringify(validJsonObjects);
          logger.info(
            `[FacebookScraper] Line-by-line repair successful: extracted ${validJsonObjects.length} valid JSON objects`
          );
          return repairedJson;
        }
      } catch (lineError) {
        logger.debug(
          `[FacebookScraper] Line-by-line repair also failed: ${
            (lineError as Error).message
          }`
        );
      }

      return null;
    }
  }

  private validateFacebookListingsData(
    listings: StandardizedListing[],
    groupUrl: string,
    feedIdForLogging: string
  ): StandardizedListing[] {
    const validatedListings: StandardizedListing[] = [];

    listings.forEach((listing, index) => {
      let isValid = true;
      const listingId = listing.sourceId || `listing_${index}`;

      // Ensure postUrl is present and valid
      if (!listing.postUrl || listing.postUrl.trim() === "") {
        logger.warn(
          `[FacebookScraper] Missing postUrl for listing ${listingId}. Constructing from group URL.`
        );
        listing.postUrl = `${groupUrl}#post-${listingId}`;
      }

      // Ensure sourceId is present and valid
      if (!listing.sourceId || listing.sourceId.trim() === "") {
        logger.warn(
          `[FacebookScraper] Missing sourceId for listing at index ${index}. Using postUrl as sourceId.`
        );
        listing.sourceId = listing.postUrl;
      }

      // Basic validation for required fields
      if (!listing.title || listing.title.trim() === "") {
        logger.warn(
          `[FacebookScraper] Missing title for listing ${listingId}. Marking as invalid.`
        );
        isValid = false;
      }

      if (isValid) {
        validatedListings.push(listing);
        logger.debug(
          `[FacebookScraper] Validated listing ${listingId}: postUrl="${listing.postUrl}", sourceId="${listing.sourceId}"`
        );
      } else {
        logger.warn(
          `[FacebookScraper] Skipping invalid listing at index ${index}`
        );
      }
    });

    logger.info(
      `[FacebookScraper] Validated ${validatedListings.length}/${listings.length} listings`
    );

    return validatedListings;
  }
}
