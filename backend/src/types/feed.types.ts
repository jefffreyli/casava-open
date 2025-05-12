export interface RssFeedCreateDTO {
  name: string;
  craigslistUrl: string;

  sourceType?: string;
}

export interface RssFeedUpdateDTO {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string;
}
