import logger from "../../../utils/logger.js";
import { batchProcessListings } from "../../processing.service.js";
import { StandardizedListing } from "../../../types/listing.types.js";
import {
  BRIGHTDATA_API_BASE_URL,
  BRIGHTDATA_FACEBOOK_DATASET_ID,
  FB_API_KEY,
  FB_MAX_POLLING_ATTEMPTS,
  FB_SNAPSHOT_POLLING_INTERVAL_MS,
} from "../constants.js";

// Helper function to delay execution
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function triggerAndPollBrightData(
  groupUrl: string,
  maxPostsToFetch: number,
  feedIdForLogging: string
): Promise<string> {
  const payload = [{ url: groupUrl, num_of_posts: maxPostsToFetch }];
  const triggerUrl = `${BRIGHTDATA_API_BASE_URL}/trigger?dataset_id=${BRIGHTDATA_FACEBOOK_DATASET_ID}&include_errors=true`;

  const triggerResponse = await fetch(triggerUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${FB_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!triggerResponse.ok) {
    const errorText = await triggerResponse.text();
    throw new Error(`Bright Data API trigger failed: ${errorText}`);
  }

  const { snapshot_id } = await triggerResponse.json();
  if (!snapshot_id)
    throw new Error("Bright Data trigger did not return a snapshot_id.");

  logger.info(
    `[BrightDataScraper][Feed:${feedIdForLogging}] Triggered snapshot ${snapshot_id}. Polling for completion...`
  );

  for (let i = 0; i < FB_MAX_POLLING_ATTEMPTS; i++) {
    await delay(FB_SNAPSHOT_POLLING_INTERVAL_MS);
    const statusUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshot_id}`;
    const statusResponse = await fetch(statusUrl, {
      headers: { Authorization: `Bearer ${FB_API_KEY}` },
    });

    if (statusResponse.status === 200) {
      const statusData = await statusResponse.json();
      if (statusData.status === "ready") {
        const downloadUrl = `${BRIGHTDATA_API_BASE_URL}/snapshot/${snapshot_id}/?format=json`;
        const downloadResponse = await fetch(downloadUrl, {
          headers: { Authorization: `Bearer ${FB_API_KEY}` },
        });
        return await downloadResponse.text();
      }
    }
  }

  throw new Error(`Bright Data snapshot ${snapshot_id} timed out.`);
}

export async function scrapeFacebookGroup(
  groupUrl: string,
  feedIdForLogging: string,
  maxPostsToFetch: number
): Promise<StandardizedListing[]> {
  logger.info(
    `[BrightDataScraper][Feed:${feedIdForLogging}] Fetching posts from: ${groupUrl}.`
  );

  if (!FB_API_KEY || !BRIGHTDATA_FACEBOOK_DATASET_ID) {
    throw new Error(
      "Facebook scraping service (Bright Data) is not configured."
    );
  }

  const rawDump = await triggerAndPollBrightData(
    groupUrl,
    maxPostsToFetch,
    feedIdForLogging
  );

  const listings = await batchProcessListings(
    [
      {
        rawFacebookDump: rawDump,
        feedIdForProcessing: feedIdForLogging,
        userIdForProcessing: null,
        sourceCityNameForProcessing: "Facebook Group",
        sourceUrl: groupUrl,
        maxPostsToExtract: maxPostsToFetch,
      },
    ],
    1,
    "system-cron",
    feedIdForLogging,
    "Facebook Group"
  );

  logger.info(
    `[BrightDataScraper][Feed:${feedIdForLogging}] Processed dump. Extracted ${listings.length} listings.`
  );
  return listings;
}
