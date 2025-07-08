// backend/src/services/city.service.ts
import { PrismaClient, City } from "@prisma/client";
import logger from "../utils/logger.js";
import crypto from "crypto";

const prisma = new PrismaClient();

/**
 * Normalize a city name from Google Places API format
 * Example: "New York, NY, USA" -> "new-york-ny-usa"
 */
export function normalizeCityName(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "") // Remove special characters except spaces
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .trim();
}

/**
 * Find or create a city based on Places API data
 */
export async function findOrCreateCity(placesData: {
  displayName: string;
  placeId?: string;
  country?: string;
  state?: string;
}): Promise<City> {
  const normalizedName = normalizeCityName(placesData.displayName);

  logger.info(
    `[CityService] Finding or creating city: ${placesData.displayName} (normalized: ${normalizedName})`
  );

  // Try to find existing city first
  let city = await prisma.city.findUnique({
    where: { name: normalizedName },
  });

  if (!city) {
    // Create new city
    city = await prisma.city.create({
      data: {
        id: crypto.randomUUID(),
        name: normalizedName,
        displayName: placesData.displayName,
        country: placesData.country || "Unknown",
        state: placesData.state,
        placeId: placesData.placeId,
        updatedAt: new Date(),
      },
    });
    logger.info(
      `[CityService] Created new city: ${city.displayName} (ID: ${city.id})`
    );
  } else {
    logger.info(
      `[CityService] Found existing city: ${city.displayName} (ID: ${city.id})`
    );
  }

  return city;
}

/**
 * Create user-city association (replaces existing cities)
 */
export async function createUserCityAssociation(
  userId: string,
  cityId: string
): Promise<void> {
  try {
    // First, delete all existing user-city associations for this user
    const deletedCount = await prisma.userCity.deleteMany({
      where: { userId },
    });

    logger.info(
      `[CityService] Deleted ${deletedCount.count} existing city associations for user: ${userId}`
    );

    // Then create the new association
    await prisma.userCity.create({
      data: {
        id: crypto.randomUUID(),
        userId,
        cityId,
      },
    });

    logger.info(
      `[CityService] Created new user-city association (replaced existing): ${userId} -> ${cityId}`
    );
  } catch (error) {
    logger.error(
      `[CityService] Error replacing user-city association: ${
        (error as Error).message
      }`
    );
    throw error;
  }
}

/**
 * Get cities associated with a user
 */
export async function getUserCities(userId: string) {
  return await prisma.userCity.findMany({
    where: { userId },
    include: {
      city: {
        include: {
          feeds: {
            include: {
              source: true,
              _count: {
                select: { listings: true },
              },
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

/**
 * Get feeds for a city that a user has access to
 */
export async function getCityFeeds(userId: string, cityId: string) {
  // First verify user has access to this city
  const userCity = await prisma.userCity.findUnique({
    where: {
      userId_cityId: {
        userId,
        cityId,
      },
    },
  });

  if (!userCity) {
    throw new Error("User does not have access to this city");
  }

  // Return feeds for this city
  return await prisma.feed.findMany({
    where: { cityId },
    include: {
      source: true,
      city: true,
      _count: {
        select: { listings: true },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
}
