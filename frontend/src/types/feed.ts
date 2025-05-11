export type FeedSource = "Facebook" | "Craigslist";

export interface Feed {
  id: number;
  name: string;
  source: FeedSource;
  updatedAt: string;
}
