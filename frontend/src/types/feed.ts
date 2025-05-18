export type FeedSource = "Facebook" | "Craigslist" | string;

export interface Feed {
  id: string;
  name: string;
  craigslistUrl: string;
  source: FeedSource;
  updatedAt: string;
  createdAt: string;
  userId?: string;

  // The 'feedId' field from your original type seems redundant if 'id' is the unique ID.
  // If your backend 'Feed' model (not RssFeed) uses 'id' as the primary key,
  // then 'feedId' here might be from an older model or can be removed.
  // For consistency with Prisma's `Feed` model `id`, we'll primarily use `id`.
  // Let's remove `feedId` if `id` serves this purpose.
  // feedId?: string;
}
