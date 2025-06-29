import { Router } from "express";
import { BadRequestError, NotFoundError } from "../types/error.types.js";
import logger from "../utils/logger.js";
import { embeddingService } from '../services/embedding.service.js';

const router = Router();

// Test endpoint to trigger different types of errors
router.get("/error/:type", (req, res, next) => {
  const { type } = req.params;
  
  try {
    switch (type) {
      case "bad-request":
        throw new BadRequestError("This is a test bad request error");
      
      case "not-found":
        throw new NotFoundError("Test resource not found");
      
      case "generic":
        throw new Error("This is a generic test error");
      
      case "async":
        // Simulate async error
        setTimeout(() => {
          throw new Error("This is an async error that should be caught");
        }, 100);
        break;
        
      case "client-error":
        // This simulates client failing to find a resource
        const result = simulateClientError();
        res.json({ result });
        break;
        
      default:
        res.json({ message: "Use /error/bad-request, /error/not-found, /error/generic, or /error/client-error" });
    }
  } catch (error) {
    logger.error("[TestRoute] Error triggered:", error);
    next(error);
  }
});

function simulateClientError() {
  // This function simulates a client error scenario
  const clients: Array<{ id: string; name: string }> = [];
  const failedClient = clients.find(c => c.id === "non-existent");
  if (!failedClient) {
    throw new NotFoundError("Client with id 'non-existent' not found");
  }
  return failedClient;
}

// Existing test route
router.get('/test', (req, res) => {
  res.json({ message: 'Test route working' });
});

// Test embedding service
router.get('/embedding-stats', async (req, res) => {
  try {
    const stats = await embeddingService.getEmbeddingStats();
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    logger.error('Failed to get embedding stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get embedding stats'
    });
  }
});

// Test embedding search (requires user cities)
router.post('/test-embedding-search', async (req, res) => {
  try {
    const { query, cities } = req.body;
    
    if (!query || !cities || !Array.isArray(cities)) {
      return res.status(400).json({
        success: false,
        error: 'Query and cities array are required'
      });
    }

    const results = await embeddingService.searchSimilarListings(query, cities, 5);
    
    res.json({
      success: true,
      query,
      cities,
      results
    });
  } catch (error) {
    logger.error('Failed to test embedding search:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to test embedding search'
    });
  }
});

export default router;