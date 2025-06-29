export interface EmbeddingConfig {
  model: string;
  dimensions: number;
  maxTokens: number;
}

export interface EmbeddingMetadata {
  title: string;
  city: string;
  price: string;
  rooms: number;
  bathrooms: number;
  amenities: string[];
  feedId: string;
  source: string;
  createdAt: string;
  [key: string]: any; // Allow additional metadata properties
}

export interface VectorSearchResult {
  listing_id: string;
  score: number;
  metadata: EmbeddingMetadata;
}

export interface EmbeddingContent {
  text: string;
  hash: string;
  version: string;
}

export interface ChatContext {
  listings: any[];
  query: string;
  userCities: string[];
  searchResults: VectorSearchResult[];
} 