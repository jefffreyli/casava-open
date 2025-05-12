export interface RssFeedCreateDTO {
  name: string;
  craigslistUrl: string;
  userId: string;
  sourceType?: string; // Optional, defaults to 'craigslist'
}

export interface RssFeedUpdateDTO {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string;
}
