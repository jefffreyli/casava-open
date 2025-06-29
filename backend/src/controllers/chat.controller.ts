import { Request, Response } from "express";
import { chatService, UserPreferences } from "../services/chat.service.js";
import logger from "../utils/logger.js";
import { z } from "zod";

// Validation schemas
const userPreferencesSchema = z.object({
  budget: z.object({
    min: z.number().min(0),
    max: z.number().min(0)
  }),
  bedrooms: z.number().min(0),
  bathrooms: z.number().min(0),
  city: z.string().min(1),
  lifestyle: z.array(z.string()).optional(),
  priorities: z.array(z.string()).optional(),
  move_in_date: z.string().optional(),
  duration: z.string().optional(),
  additional_requirements: z.string().optional()
});

const chatMessageSchema = z.object({
  message: z.string().min(1),
  sessionId: z.string().min(1),
  preferences: userPreferencesSchema
});

export class ChatController {
  /**
   * Process a chat message and return AI response with listings
   */
  async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      logger.info('[ChatController] Processing chat message');

      // Validate request body
      const validation = chatMessageSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Invalid request data',
          details: validation.error.errors
        });
        return;
      }

      const { message, sessionId, preferences } = validation.data;

      // Process the message
      const response = await chatService.processMessage(sessionId, message, preferences);

      logger.info(`[ChatController] Generated response with ${response.listings.length} listings`);

      res.status(200).json({
        success: true,
        data: {
          message: response.message,
          listings: response.listings,
          suggestedQuestions: response.suggestedQuestions,
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('[ChatController] Failed to process chat message:', error);
      res.status(500).json({
        error: 'Failed to process chat message',
        message: (error as Error).message
      });
    }
  }

  /**
   * Get conversation history for a session
   */
  async getConversationHistory(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;

      if (!sessionId) {
        res.status(400).json({
          error: 'Session ID is required'
        });
        return;
      }

      const history = chatService.getConversationHistory(sessionId);

      res.status(200).json({
        success: true,
        data: {
          history,
          count: history.length
        }
      });

    } catch (error) {
      logger.error('[ChatController] Failed to get conversation history:', error);
      res.status(500).json({
        error: 'Failed to get conversation history',
        message: (error as Error).message
      });
    }
  }

  /**
   * Clear conversation history for a session
   */
  async clearConversation(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;

      if (!sessionId) {
        res.status(400).json({
          error: 'Session ID is required'
        });
        return;
      }

      chatService.clearConversation(sessionId);

      res.status(200).json({
        success: true,
        message: 'Conversation cleared successfully'
      });

    } catch (error) {
      logger.error('[ChatController] Failed to clear conversation:', error);
      res.status(500).json({
        error: 'Failed to clear conversation',
        message: (error as Error).message
      });
    }
  }

  /**
   * Stream chat response for low latency (Server-Sent Events)
   */
  async streamMessage(req: Request, res: Response): Promise<void> {
    try {
      logger.info('[ChatController] Starting streaming chat response');

      // Validate request body
      const validation = chatMessageSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Invalid request data',
          details: validation.error.errors
        });
        return;
      }

      const { message, sessionId, preferences } = validation.data;

      // Set up Server-Sent Events
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');

      // Send initial acknowledgment
      res.write(`data: ${JSON.stringify({ type: 'start', message: 'Processing your request...' })}\n\n`);

      try {
        // Process the message
        const response = await chatService.processMessage(sessionId, message, preferences);

        // Send the complete response
        res.write(`data: ${JSON.stringify({
          type: 'complete',
          data: {
            message: response.message,
            listings: response.listings,
            suggestedQuestions: response.suggestedQuestions,
            timestamp: new Date().toISOString()
          }
        })}\n\n`);

        // Send end signal
        res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`);

      } catch (error) {
        logger.error('[ChatController] Error in streaming response:', error);
        res.write(`data: ${JSON.stringify({
          type: 'error',
          error: 'Failed to process your message. Please try again.'
        })}\n\n`);
      }

      res.end();

    } catch (error) {
      logger.error('[ChatController] Failed to setup streaming response:', error);
      res.status(500).json({
        error: 'Failed to setup streaming response',
        message: (error as Error).message
      });
    }
  }
}

export const chatController = new ChatController();