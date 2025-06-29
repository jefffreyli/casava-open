import { Router } from 'express';
import { AssistantController } from '../controllers/assistant.controller.js';
import { authenticateTokenMiddleware } from '../middleware/auth.middleware.js';

const router = Router();
const assistantController = new AssistantController();

// Get personalized results based on user preferences and embeddings (allow without auth)
router.post('/results', assistantController.getResults);

// Get recommended listings for a specific query (allow without auth)
router.post('/search', assistantController.searchListings);

export { router as assistantRoutes };