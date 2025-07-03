import express from 'express';
import { AssistantController } from '../controllers/assistant.controller.js';
import { authenticateTokenMiddleware } from '../middleware/auth.middleware.js';

const router = express.Router();
const assistantController = new AssistantController();

// Get personalized results based on user preferences and embeddings
router.post('/results', authenticateTokenMiddleware, assistantController.getResults);

// Get recommended listings for a specific query
router.post('/search', authenticateTokenMiddleware, assistantController.searchListings);

// Note: Removed non-existent getPersonalizedResults route

// New preference routes
router.get('/preferences', authenticateTokenMiddleware, assistantController.getUserPreferences);
router.post('/preferences', authenticateTokenMiddleware, assistantController.saveUserPreferences);

export default router;