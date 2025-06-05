import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Listing } from "@/types";

export const useLikedListings = () => {
  const { data: session } = useSession();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLike = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!session?.user) {
        setError("You must be logged in to like listings");
        return false;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/liked/${listingId}/toggle`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to toggle like status");
        }

        const data = await response.json();
        return data.isLiked;
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [session]
  );

  const checkLikeStatus = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!session?.user) return false;

      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/liked/${listingId}/status`,
          {
            credentials: "include",
          }
        );

        if (response.status === 404) {
          return false;
        }

        if (!response.ok) {
          throw new Error("Failed to check like status");
        }

        const data = await response.json();
        return data.isLiked;
      } catch (err) {
        console.error("Error checking like status:", err);
        return false;
      }
    },
    [session]
  );

  const getLikedListings = useCallback(async (): Promise<Listing[]> => {
    if (!session?.user) return [];

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`http://localhost:3001/api/listings/liked`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch liked listings");
      }

      const data = await response.json();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  return {
    toggleLike,
    checkLikeStatus,
    getLikedListings,
    isLoading,
    error,
  };
};
