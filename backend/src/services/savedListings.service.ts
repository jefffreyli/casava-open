import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export class SavedListingsService {
  async toggleSave(userId: string, listingId: string): Promise<boolean> {
    try {
      // Check if the listing exists
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      // Check if the user has already saved the listing
      const existingSave = await prisma.user.findFirst({
        where: {
          id: userId,
          savedListings: {
            some: {
              id: listingId,
            },
          },
        },
      });

      if (existingSave) {
        // Unsave the listing
        await prisma.user.update({
          where: { id: userId },
          data: {
            savedListings: {
              disconnect: { id: listingId },
            },
          },
        });
        return false;
      } else {
        // Save the listing
        await prisma.user.update({
          where: { id: userId },
          data: {
            savedListings: {
              connect: { id: listingId },
            },
          },
        });
        return true;
      }
    } catch (error) {
      console.error("Error in toggleSave:", error);
      throw error;
    }
  }

  async getSavedListings(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          savedListings: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      return user.savedListings;
    } catch (error) {
      console.error("Error in getSavedListings:", error);
      throw error;
    }
  }

  async isListingSaved(userId: string, listingId: string): Promise<boolean> {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing) {
      return false;
    }
    try {
      // First check if both user and listing exist
      const [user, listing] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
        }),
        prisma.listing.findUnique({
          where: { id: listingId },
        }),
      ]);

      if (!user) {
        throw new Error("User not found");
      }

      if (!listing) {
        throw new Error("Listing not found");
      }

      // Now check if the user has saved the listing
      const savedListing = await prisma.user.findFirst({
        where: {
          id: userId,
          savedListings: {
            some: {
              id: listingId,
            },
          },
        },
        select: {
          id: true,
        },
      });

      return !!savedListing;
    } catch (error) {
      console.error("Error in isListingSaved:", error);
      if (error instanceof Error) {
        throw error; // Re-throw specific errors
      }
      throw new Error("Failed to check save status");
    }
  }
}
