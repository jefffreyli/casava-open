import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AssistantService } from '../services/assistant.service.js';
import logger from '../utils/logger.js';
import { BaseController } from "./base.controller.js";
import { prisma } from "../lib/prisma.js";

const assistantResultsSchema = z.object({
  userInput: z.string().optional(),
  preferences: z.object({
    budget: z.object({
      min: z.number().min(0),
      max: z.number().min(0)
    }),
    bedrooms: z.number().min(0),
    bathrooms: z.number().min(0).optional(),
    city: z.string(),
    location: z.string().optional(),
    lifestyle: z.array(z.string()).optional(),
    priorities: z.array(z.string()).optional(),
    moveInDate: z.string().optional(),
    duration: z.string().optional(),
    additionalRequirements: z.string().optional()
  })
});

const searchSchema = z.object({
  query: z.string(),
  city: z.string(),
  limit: z.number().min(1).max(50).default(10)
});

const preferencesSchema = z.object({
  budget: z.object({
    min: z.number(),
    max: z.number(),
  }),
  bedrooms: z.number(),
  bathrooms: z.number(),
  lifestyle: z.array(z.string()),
  priorities: z.array(z.string()),
  moveInDate: z.string(),
  duration: z.string(),
  city: z.string(),
});

export class AssistantController extends BaseController {
  private assistantService: AssistantService;

  constructor() {
    super();
    this.assistantService = new AssistantService();
  }

  getResults = async (req: Request, res: Response, next: NextFunction) => {
    try {
      logger.info('Raw assistant results request body:', req.body);
      
      const validatedData = assistantResultsSchema.parse(req.body);
      const userId = req.user?.id;

      logger.info('Assistant results request', {
        city: validatedData.preferences.city,
        budget: validatedData.preferences.budget,
        userInput: validatedData.userInput?.substring(0, 100)
      });

      const results = await this.assistantService.getPersonalizedResults(
        validatedData.preferences,
        validatedData.userInput,
        userId
      );

      res.json({
        success: true,
        data: results
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.error('Validation error in assistant results:', {
          errors: error.errors,
          requestBody: req.body
        });
        return res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: error.errors
        });
      }
      logger.error('Unexpected error in assistant results:', error);
      next(error);
    }
  };

  searchListings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validatedData = searchSchema.parse(req.body);
      const userId = req.user?.id;

      logger.info('Assistant search request', {
        query: validatedData.query.substring(0, 100),
        city: validatedData.city,
        limit: validatedData.limit
      });

      const results = await this.assistantService.searchListings(
        validatedData.query,
        validatedData.city,
        validatedData.limit,
        userId
      );

      res.json({
        success: true,
        data: results
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: error.errors
        });
      }
      next(error);
    }
  };

  public getUserPreferences = async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const preferences = await prisma.userPreferences.findUnique({
        where: { user_id: userId },
      });

      return res.json({ preferences });
    } catch (error) {
      logger.error("Error getting user preferences:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  };

  public saveUserPreferences = async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validationResult = preferencesSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: "Invalid preferences format" });
      }

      const preferences = validationResult.data;
      
      const savedPreferences = await prisma.userPreferences.upsert({
        where: { user_id: userId },
        update: {
          budget_min: preferences.budget.min,
          budget_max: preferences.budget.max,
          bedrooms: preferences.bedrooms,
          bathrooms: preferences.bathrooms,
          lifestyle: preferences.lifestyle,
          priorities: preferences.priorities,
          move_in_date: new Date(preferences.moveInDate),
          duration: preferences.duration,
          city: preferences.city,
          updated_at: new Date(),
        },
        create: {
          user_id: userId,
          budget_min: preferences.budget.min,
          budget_max: preferences.budget.max,
          bedrooms: preferences.bedrooms,
          bathrooms: preferences.bathrooms,
          lifestyle: preferences.lifestyle,
          priorities: preferences.priorities,
          move_in_date: new Date(preferences.moveInDate),
          duration: preferences.duration,
          city: preferences.city,
          created_at: new Date(),
          updated_at: new Date(),
        },
      });

      return res.json({ preferences: savedPreferences });
    } catch (error) {
      logger.error("Error saving user preferences:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  };
}