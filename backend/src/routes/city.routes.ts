// backend/src/routes/city.routes.ts
import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger.js";
import { authenticateTokenMiddleware } from "../middleware/auth.middleware.js";

const router = Router();
const prisma = new PrismaClient();

// Get all available cities
router.get("/", async (req: Request, res: Response) => {
  try {
    logger.info("[CityRoutes] Fetching all available cities");
    
    const cities = await prisma.city.findMany({
      select: {
        id: true,
        name: true,
        displayName: true,
        country: true,
        state: true,
      },
      orderBy: {
        displayName: 'asc'
      }
    });

    logger.info(`[CityRoutes] Found ${cities.length} cities`);
    
    res.json({
      success: true,
      data: cities
    });
  } catch (error) {
    logger.error("[CityRoutes] Error fetching cities:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch cities"
    });
  }
});

// Get cities for the current authenticated user
router.get("/me", authenticateTokenMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "User not authenticated"
      });
    }

    logger.info(`[CityRoutes] Fetching cities for user: ${userId}`);
    
    const userCities = await prisma.userCity.findMany({
      where: { userId },
      include: {
        city: {
          select: {
            id: true,
            name: true,
            displayName: true,
            country: true,
            state: true,
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    const cities = userCities.map(uc => uc.city);

    logger.info(`[CityRoutes] Found ${cities.length} cities for user: ${userId}`);
    
    res.json({
      success: true,
      data: cities
    });
  } catch (error) {
    logger.error("[CityRoutes] Error fetching user cities:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch user cities"
    });
  }
});

// Reset user's location by removing userId from feeds and deleting user_cities entries
router.post("/reset", authenticateTokenMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "User not authenticated"
      });
    }

    logger.info(`[CityRoutes] Resetting location for user: ${userId}`);
    
    // Start a transaction to ensure both operations complete or neither does
    await prisma.$transaction(async (tx) => {
      // Remove userId from feeds
      await tx.feed.updateMany({
        where: { userId },
        data: { userId: null }
      });

      // Delete user_cities entries
      await tx.userCity.deleteMany({
        where: { userId }
      });
    });

    logger.info(`[CityRoutes] Successfully reset location for user: ${userId}`);
    
    res.json({
      success: true,
      message: "Location reset successful"
    });
  } catch (error) {
    logger.error("[CityRoutes] Error resetting user location:", error);
    res.status(500).json({
      success: false,
      error: "Failed to reset location"
    });
  }
});

export default router;