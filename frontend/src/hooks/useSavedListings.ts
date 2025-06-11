import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Listing } from "@/types";

export const useSavedListings = () => {
  const { data: session } = useSession();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSave = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!session?.user) {
        setError("You must be logged in to save listings");
        return false;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/saved/${listingId}/toggle`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to toggle save status");
        }

        const data = await response.json();
        return data.isSaved;
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [session]
  );

  const checkSavedStatus = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!session?.user) return false;

      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/saved/${listingId}/status`,
          {
            credentials: "include",
          }
        );

        if (response.status === 404) {
          return false;
        }

        if (!response.ok) {
          throw new Error("Failed to check save status");
        }

        const data = await response.json();
        return data.isSaved;
      } catch (err) {
        console.error("Error checking save status:", err);
        return false;
      }
    },
    [session]
  );

  const getSavedListings = useCallback(async (): Promise<Listing[]> => {
    if (!session?.user) return [];

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`http://localhost:3001/api/listings/saved`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch saved listings");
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
    toggleSave,
    checkSavedStatus,
    getSavedListings,
    isLoading,
    error,
  };
};
