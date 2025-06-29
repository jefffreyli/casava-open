import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import logger from "../utils/logger.js";

const router = Router();

// POST /api/chat/message - Send a chat message and get AI response
router.post("/message", chatController.sendMessage.bind(chatController));
logger.info("[ChatRoutes] POST /message route configured.");

// POST /api/chat/stream - Stream chat response for low latency
router.post("/stream", chatController.streamMessage.bind(chatController));
logger.info("[ChatRoutes] POST /stream route configured.");

// GET /api/chat/history/:sessionId - Get conversation history
router.get("/history/:sessionId", chatController.getConversationHistory.bind(chatController));
logger.info("[ChatRoutes] GET /history/:sessionId route configured.");

// DELETE /api/chat/history/:sessionId - Clear conversation history
router.delete("/history/:sessionId", chatController.clearConversation.bind(chatController));
logger.info("[ChatRoutes] DELETE /history/:sessionId route configured.");

export default router;