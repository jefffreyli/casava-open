// frontend/src/types/feed.ts
export type FeedSource = "Facebook" | "Craigslist" | "Airbnb" | "RedNote" | string;

export type InitialScrapeStatusType =
  | "NONE"
  | "PENDING"
  | "FETCHING_LISTINGS"
  | "PROCESSING_LISTINGS"
  | "SAVING_LISTINGS"
  | "COMPLETED"
  | "FAILED";

export interface Feed {
  id: string;
  name: string;
  destination: string;
  craigslistUrl: string;
  source: FeedSource;
  updatedAt: string;
  createdAt: string;
  userId?: string;
  initialScrapeStatus?: InitialScrapeStatusType;
  initialScrapeProgress?: number | null;
  initialScrapeMessage?: string | null;
  // Fields for recurring cron (if you've added them from the previous plan)
  cronEnabled?: boolean;
  cronSchedule?: string | null;
  lastScrapedAt?: string | null; // Keep as string for transfer, convert to Date if needed
  nextScrapeAt?: string | null;
  scrapeStatus?: string; // Match your ScrapeStatus enum from backend (e.g., 'IDLE', 'RUNNING')
  lastScrapeError?: string | null;
}
