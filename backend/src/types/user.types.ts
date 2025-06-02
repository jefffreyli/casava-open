export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  rssFeeds: string[]; // ids of feeds the user is subscribed to
  listings: string[]; // ids of listings the user is watching from the feeds
  likedListings: string[]; // ids of listings the user has liked
}
