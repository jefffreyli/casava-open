import { GoogleGenAI } from '@google/genai';
import { prisma } from '../utils/prisma.js';
import { StandardizedListing } from '../types/listing.types.js';
import { 
  EmbeddingConfig, 
  EmbeddingMetadata, 
  VectorSearchResult, 
  EmbeddingContent 
} from '../types/embedding.types.js';
import logger from '../utils/logger.js';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const EMBEDDING_CONFIG: EmbeddingConfig = {
  model: 'text-embedding-004',
  dimensions: 768,
  maxTokens: 8192
};

export class EmbeddingService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ 
      apiKey: process.env.GEMINI_API_KEY! 
    });
  }

  /**
   * Initialize pgvector extension and embeddings table
   */
  async initialize(): Promise<void> {
    try {
      // Check if pgvector extension is available (this is a simple query that works)
      const extensionCheck = await prisma.$queryRaw<{ exists: boolean }[]>`
        SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'vector') as exists;
      `;
      
      if (!extensionCheck[0]?.exists) {
        logger.warn('[EmbeddingService] pgvector extension is not installed - embeddings will be disabled');
        return;
      }

      // Try to verify embeddings table exists - if it doesn't, that's okay for development
      const tableExists = await prisma.$queryRaw<{ exists: boolean }[]>`
        SELECT EXISTS (
          SELECT 1 
          FROM information_schema.tables 
          WHERE table_schema = 'public' AND table_name = 'embeddings'
        ) AS exists;
      `;

      if (tableExists[0]?.exists) {
        logger.info('[EmbeddingService] PostgreSQL pgvector initialized successfully');
      } else {
        logger.warn('[EmbeddingService] Embeddings table does not exist - embeddings will be disabled until table is created');
      }
    } catch (error) {
      logger.error('[EmbeddingService] Failed to initialize pgvector:', error);
      throw error;
    }
  }

  /**
   * Generate embedding content for a listing
   */
  private createEmbeddingContent(listing: StandardizedListing): EmbeddingContent {
    const content = `
Title: ${listing.title}

Description: ${listing.description}

Location: ${listing.address.street}, ${listing.address.city}, ${listing.address.state} ${listing.address.postalCode}

Price: ${listing.price}

Property Details: ${listing.rooms} bedroom${listing.rooms !== 1 ? 's' : ''}, ${listing.bathrooms} bathroom${listing.bathrooms !== 1 ? 's' : ''}

Amenities: ${listing.amenities.length > 0 ? listing.amenities.join(', ') : 'None specified'}

Availability: Available from ${listing.availableFrom} to ${listing.availableTo}

${listing.parking ? 'Parking available' : 'No parking mentioned'}

${listing.genderPreference ? `Gender preference: ${listing.genderPreference}` : ''}

Source: ${listing.source}
    `.trim();

    const hash = crypto.createHash('sha256').update(content).digest('hex');
    
    return {
      text: content,
      hash,
      version: EMBEDDING_CONFIG.model
    };
  }

  /**
   * Generate embedding vector using Gemini
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.ai.models.embedContent({
        model: EMBEDDING_CONFIG.model,
        contents: text,
        config: {
          taskType: 'RETRIEVAL_DOCUMENT'
        }
      });

      if (!response.embeddings?.[0]?.values) {
        throw new Error('No embedding values returned from Gemini');
      }

      return response.embeddings[0].values;
    } catch (error) {
      logger.error('[EmbeddingService] Failed to generate embedding:', error);
      throw new Error(`Failed to generate embedding: ${(error as Error).message}`);
    }
  }

  /**
   * Create metadata for PostgreSQL storage
   */
  private createEmbeddingMetadata(listing: StandardizedListing): EmbeddingMetadata {
    return {
      title: listing.title,
      city: listing.address.city,
      price: listing.price,
      rooms: listing.rooms,
      bathrooms: listing.bathrooms,
      amenities: listing.amenities,
      feedId: listing.feedId,
      source: listing.source,
      createdAt: new Date().toISOString()
    };
  }

  /**
   * Generate and store embedding for a listing in PostgreSQL
   */
  async generateAndStoreEmbedding(listing: StandardizedListing): Promise<void> {
    try {
      logger.info(`[EmbeddingService] Processing embedding for listing ${listing.casavaId}`);

      // Generate embedding content and vector
      const content = this.createEmbeddingContent(listing);
      const embedding = await this.generateEmbedding(content.text);
      const metadata = this.createEmbeddingMetadata(listing);

      // Convert embedding array to PostgreSQL vector format
      const vectorString = `[${embedding.join(',')}]`;

      // Upsert embedding in PostgreSQL
      await prisma.$executeRaw`
        INSERT INTO embeddings (listing_id, embedding, content_hash, metadata)
        VALUES (${listing.casavaId}, ${vectorString}::vector, ${content.hash}, ${JSON.stringify(metadata)}::jsonb)
        ON CONFLICT (listing_id) 
        DO UPDATE SET 
          embedding = EXCLUDED.embedding,
          content_hash = EXCLUDED.content_hash,
          metadata = EXCLUDED.metadata,
          updated_at = NOW()
      `;

      logger.info(`[EmbeddingService] Successfully processed embedding for ${listing.casavaId}`);
    } catch (error) {
      logger.error(`[EmbeddingService] Failed to process embedding for ${listing.casavaId}:`, error);
      throw error;
    }
  }

  /**
   * Search for similar listings using pgvector cosine similarity
   */
  async searchSimilarListings(
    query: string, 
    userCities: string[], 
    topK: number = 10
  ): Promise<VectorSearchResult[]> {
    try {
      logger.info(`[EmbeddingService] Searching for listings in cities: ${userCities.join(', ')}`);

      // Generate query embedding
      const queryEmbedding = await this.generateEmbedding(query);
      const queryVector = `[${queryEmbedding.join(',')}]`;

      // Search using pgvector cosine similarity with city filtering
      const results = await prisma.$queryRaw<Array<{
        listing_id: string;
        cosine_distance: number;
        metadata: any;
      }>>`
        SELECT 
          listing_id,
          embedding <=> ${queryVector}::vector as cosine_distance,
          metadata
        FROM embeddings 
        WHERE metadata->>'city' = ANY(${userCities})
        ORDER BY embedding <=> ${queryVector}::vector
        LIMIT ${topK}
      `;

      // Transform results
      const searchResults: VectorSearchResult[] = results.map(row => ({
        listing_id: row.listing_id,
        score: 1 - row.cosine_distance, // Convert distance to similarity score
        metadata: row.metadata as EmbeddingMetadata
      }));

      logger.info(`[EmbeddingService] Found ${searchResults.length} similar listings`);
      return searchResults;
    } catch (error) {
      logger.error('[EmbeddingService] Failed to search similar listings:', error);
      throw new Error(`Failed to search similar listings: ${(error as Error).message}`);
    }
  }

  /**
   * Delete embedding from PostgreSQL
   */
  async deleteEmbedding(listingId: string): Promise<void> {
    try {
      await prisma.$executeRaw`
        DELETE FROM embeddings WHERE listing_id = ${listingId}
      `;
      logger.info(`[EmbeddingService] Deleted embedding for listing ${listingId}`);
    } catch (error) {
      logger.error(`[EmbeddingService] Failed to delete embedding for ${listingId}:`, error);
      throw error;
    }
  }

  /**
   * Batch process embeddings for multiple listings
   */
  async batchProcessEmbeddings(listings: StandardizedListing[]): Promise<void> {
    logger.info(`[EmbeddingService] Batch processing ${listings.length} embeddings`);

    const batchSize = 5; // Process in smaller batches to avoid rate limits
    for (let i = 0; i < listings.length; i += batchSize) {
      const batch = listings.slice(i, i + batchSize);
      
      // Process embeddings in parallel
      await Promise.all(
        batch.map(listing => this.generateAndStoreEmbedding(listing))
      );
      
      // Small delay between batches to respect rate limits
      if (i + batchSize < listings.length) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    logger.info(`[EmbeddingService] Completed batch processing ${listings.length} embeddings`);
  }

  /**
   * Get embedding statistics
   */
  async getEmbeddingStats(): Promise<{
    totalEmbeddings: number;
    citiesWithEmbeddings: string[];
    lastUpdated: Date | null;
  }> {
    try {
      const stats = await prisma.$queryRaw<Array<{
        total_embeddings: number;
        cities: string[];
        last_updated: Date | null;
      }>>`
        SELECT 
          COUNT(*) as total_embeddings,
          ARRAY_AGG(DISTINCT metadata->>'city') as cities,
          MAX(updated_at) as last_updated
        FROM embeddings
      `;

      const result = stats[0];
      return {
        totalEmbeddings: Number(result.total_embeddings),
        citiesWithEmbeddings: result.cities || [],
        lastUpdated: result.last_updated
      };
    } catch (error) {
      logger.error('[EmbeddingService] Failed to get embedding stats:', error);
      throw error;
    }
  }
}

// Create singleton instance
export const embeddingService = new EmbeddingService(); 