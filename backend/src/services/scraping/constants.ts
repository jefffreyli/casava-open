// General
export const MAX_RETRIES_PER_PAGE = 2;
export const RETRY_DELAY_MS = 3000;
export const MAX_ITEMS_FOR_CHANGE_CHECK = 25;

// Craigslist
export const CL_SEARCH_PAGE_FETCH_TIMEOUT_MS = 90000;
export const CL_DETAIL_PAGE_FETCH_TIMEOUT_MS = 75000;
export const CL_CONCURRENT_DETAIL_FETCHES_INITIAL = 3;
export const CL_CONCURRENT_DETAIL_FETCHES_CRON = 3;

// Facebook
export const FB_API_KEY = process.env.FB_API_KEY;
export const BRIGHTDATA_FACEBOOK_DATASET_ID =
  process.env.BRIGHTDATA_FACEBOOK_DATASET_ID;
export const BRIGHTDATA_API_BASE_URL = "https://api.brightdata.com/datasets/v3";
export const FB_MAX_POSTS_TO_FETCH_PER_RUN = 15;
export const FB_SNAPSHOT_POLLING_INTERVAL_MS = parseInt(
  process.env.FB_SNAPSHOT_POLLING_INTERVAL_MS || "30000",
  10
);
export const FB_MAX_POLLING_ATTEMPTS = parseInt(
  process.env.FB_MAX_POLLING_ATTEMPTS || "20",
  10
);

// Browser
export const BRIGHTDATA_WEBSOCKET_URL =
  process.env.BRIGHTDATA_SCRAPING_BROWSER_URL;
