// backend/src/types/feed.types.ts

// DTO for creating a new Feed (used by the frontend and controller)
export interface FeedCreateDTO {
  name: string; // User-defined alias for the feed
  destination: string; // The destination city/area to monitor
  // sourceType is not strictly needed here if we assume feeds created via this flow are 'craigslist'
  // but can be kept if you plan to support other types directly via this DTO in the future.
  sourceType?: string; // Optional: defaults to 'craigslist' or derived
}

// DTO for updating an existing Feed
export interface FeedUpdateDTO {
  name?: string;
  destination?: string; // Updated to match create DTO
  sourceType?: string;
}

// Interface representing a Feed object, aligning with Prisma model
// This can be used for responses or internal representations.
export interface FeedObject {
  id: string;
  name: string;
  url: string;
  userId: string;
  sourceId: string;
  createdAt: Date;
  updatedAt: Date;
  // Potentially include related data like source details or recent listings
  // source?: Source;
  // listings?: Listing[];
}
