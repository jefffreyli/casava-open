// Types related to listings and their sources

export enum ListingIntent {
  OFFERING = "OFFERING",
  LOOKING = "LOOKING",
}

export enum ListingSource {
  FACEBOOK = "facebook",
  CRAIGSLIST = "craigslist",
}

export enum ContactMethod {
  PHONE = "PHONE",
  EMAIL = "EMAIL",
  TEXT = "TEXT",
  WHATSAPP = "WHATSAPP",
  MESSENGER = "MESSENGER",
  OTHER = "OTHER",
}

export interface Listing {
  id: string;
  casava_id: string;
  source_id: string;
  title: string;
  description: string;
  address_street: string;
  address_city: string;
  address_state: string;
  address_postalCode: number;
  address_country: string;
  price: number;
  availableFrom: Date;
  availableTo: Date;
  rooms: number;
  bathrooms: number;
  amenities: string[];
  contactMethod: ContactMethod;
  images: string[];
  parking: boolean;
  gender_preference: string;
  post_time: string;
  post_url: string;
  source: ListingSource;
  intent: ListingIntent;
  userId: string;
  feed_link: string;
}

export interface FacebookListing extends Listing {
  source: ListingSource.FACEBOOK;
}

export interface CraigslistListing extends Listing {
  source: ListingSource.CRAIGSLIST;
  title: string;
}

export interface FacebookPost {
  facebookUrl: string;
  id: string;
  feedbackId: string;
  user: {
    id: string;
    name: string;
    profileUrl?: string;
    profilePic?: string;
  };
  date: string;
  time?: string;
  url: string;
  text: string;
  attachments?: Array<{
    __typename?: string;
    photo_image?: {
      uri: string;
      height: number;
      width: number;
    };
    url?: string;
    id?: string;
    thumbnail?: string;
    image?: {
      uri: string;
      height: number;
      width: number;
    };
  }>;
  likesCount?: number;
  commentsCount?: number;
}

export interface CraigslistPost {
  id: string;
  url: string;
  title: string;
  datetime: string;
  location: string;
  category: string;
  price: string;
  label: string;
  longitude?: string;
  latitude?: string;
  mapAccuracy?: string;
  post: string;
  notices?: string[];
  pics?: string[];
  amenities?: string[];
  bedrooms?: string;
  bathrooms?: string;
  space?: string;
  availableFrom?: string;
  rentPeriod?: string;
  phoneNumbers?: string[];
  address?: {
    postalCode: string;
    street: string;
    city: string;
    region: string;
    country: string;
  };
}

export interface ProcessedListing {
  success: boolean;
  data?: Listing;
  rawText: string;
  error?: string;
}

export interface ListingStats {
  totalCount: number;
  facebookCount: number;
  craigslistCount: number;
  offeringCount: number;
  lookingCount: number;
}
