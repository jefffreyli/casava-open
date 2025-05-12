export type FeedSource = "Facebook" | "Craigslist" | string;

export interface Feed {
  id: string;
  name: string;
  craigslistUrl: string;
  source: FeedSource;
  updatedAt: string;
  createdAt: string;
  feedId?: string;
  userId?: string;
}
