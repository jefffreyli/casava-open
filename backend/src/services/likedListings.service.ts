import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export class LikedListingsService {
  async toggleLike(userId: string, listingId: string): Promise<boolean> {
    try {
      // Check if the listing exists
      const listing = await prisma.listing.findUnique({
        where: { id: listingId },
      });

      if (!listing) {
        throw new Error("Listing not found");
      }

      // Check if the user has already liked the listing
      const existingLike = await prisma.user.findFirst({
        where: {
          id: userId,
          likedListings: {
            some: {
              id: listingId,
            },
          },
        },
      });

      if (existingLike) {
        // Unlike the listing
        await prisma.user.update({
          where: { id: userId },
          data: {
            likedListings: {
              disconnect: { id: listingId },
            },
          },
        });
        return false;
      } else {
        // Like the listing
        await prisma.user.update({
          where: { id: userId },
          data: {
            likedListings: {
              connect: { id: listingId },
            },
          },
        });
        return true;
      }
    } catch (error) {
      console.error("Error in toggleLike:", error);
      throw error;
    }
  }

  async getLikedListings(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          likedListings: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      return user.likedListings;
    } catch (error) {
      console.error("Error in getLikedListings:", error);
      throw error;
    }
  }

  async isListingLiked(userId: string, listingId: string): Promise<boolean> {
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

      // Now check if the user has liked the listing
      const likedListing = await prisma.user.findFirst({
        where: {
          id: userId,
          likedListings: {
            some: {
              id: listingId,
            },
          },
        },
        select: {
          id: true,
        },
      });

      return !!likedListing;
    } catch (error) {
      console.error("Error in isListingLiked:", error);
      if (error instanceof Error) {
        throw error; // Re-throw specific errors
      }
      throw new Error("Failed to check like status");
    }
  }
}
