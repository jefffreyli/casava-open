/**
 * Utility to verify the complete listings → embeddings → chat flow
 * This can be run manually to test the integration
 */
import { prisma } from './prisma.js';
import { embeddingService } from '../services/embedding.service.js';
import logger from './logger.js';

export async function verifyEmbeddingsFlow(): Promise<void> {
  try {
    logger.info('[VerifyEmbeddingsFlow] Starting verification...');

    // 1. Check if there are listings in the main table
    const listingsCount = await prisma.listing.count();
    logger.info(`[VerifyEmbeddingsFlow] Found ${listingsCount} listings in main table`);

    if (listingsCount === 0) {
      logger.warn('[VerifyEmbeddingsFlow] No listings found in main table');
      return;
    }

    // 2. Check if embeddings table exists and has data
    const embeddingStats = await embeddingService.getEmbeddingStats();
    logger.info(`[VerifyEmbeddingsFlow] Embedding stats:`, embeddingStats);

    // 3. Sample a few recent listings to check embedding generation
    const recentListings = await prisma.listing.findMany({
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        casavaId: true,
        title: true,
        addressCity: true,
        createdAt: true
      }
    });

    logger.info(`[VerifyEmbeddingsFlow] Recent listings:`, recentListings);

    // 4. Check if these listings have embeddings
    for (const listing of recentListings) {
      const embedding = await prisma.$queryRaw<Array<{ listing_id: string }>>`
        SELECT listing_id FROM embeddings WHERE listing_id = ${listing.casavaId}
      `;
      
      const hasEmbedding = embedding.length > 0;
      logger.info(`[VerifyEmbeddingsFlow] Listing ${listing.casavaId} (${listing.title}) has embedding: ${hasEmbedding}`);
    }

    // 5. Test search functionality
    if (embeddingStats.totalEmbeddings > 0) {
      logger.info('[VerifyEmbeddingsFlow] Testing semantic search...');
      
      const searchResults = await embeddingService.searchSimilarListings(
        "looking for a nice apartment with good amenities",
        embeddingStats.citiesWithEmbeddings.slice(0, 1), // Use first city
        3
      );

      logger.info(`[VerifyEmbeddingsFlow] Search returned ${searchResults.length} results:`, 
        searchResults.map(r => ({ listing_id: r.listing_id, score: r.score, city: r.metadata.city }))
      );
    }

    logger.info('[VerifyEmbeddingsFlow] Verification completed successfully!');

  } catch (error) {
    logger.error('[VerifyEmbeddingsFlow] Verification failed:', error);
    throw error;
  }
}

// Export for manual testing
if (import.meta.url === `file://${process.argv[1]}`) {
  verifyEmbeddingsFlow()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}