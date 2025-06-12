// backend/src/services/scraping/types.ts

export interface CraigslistRawItem {
  id: string;
  title: string;
  post_url: string;
  initialDescription: string;
  postDateISO?: string;
  scrapedPostDateText?: string;
  priceStr: string;
  locationText: string;
  searchPageImages: string[];
}

export interface CraigslistScrapedDetail {
  post_url: string;
  rawHtmlDescription: string;
  rawTextDescription: string;
  detailPageImages: string[];
  jsonDataFromDetail: any;
  scrapedSuccessfully: boolean;
  extractedPostTime?: string;
  extractedPostTimeText?: string;
  extractedUpdatedTimeText?: string;
  extractedAvailableDateText?: string;
}
