import { useState, useCallback, useEffect } from "react";
import { useSession, SessionContextValue } from "next-auth/react";
import { Listing } from "@/types";
import { toast } from "sonner";
import logger from "@/utils/logger";

// --- Module-level global state and logic ---

const savedStatusMap = new Map<string, boolean>();
const statusUpdateQueue = new Set<string>();
let debounceTimer: NodeJS.Timeout | null = null;
const listeners = new Set<() => void>();

const broadcastUpdate = () => {
  listeners.forEach((listener) => listener());
};

const processStatusQueue = async (session: SessionContextValue["data"]) => {
  if (statusUpdateQueue.size === 0 || !session?.user) {
    return;
  }

  const idsToCheck = [...statusUpdateQueue];
  statusUpdateQueue.clear();
  debounceTimer = null;

  try {
    const response = await fetch(
      `http://localhost:3001/api/listings/saved/batch/status`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ listingIds: idsToCheck }),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Batch status check failed with status: ${response.status}`
      );
    }

    const statuses = await response.json();
    let changed = false;
    for (const id of idsToCheck) {
      const newStatus = !!statuses[id];
      if (savedStatusMap.get(id) !== newStatus) {
        savedStatusMap.set(id, newStatus);
        changed = true;
      }
    }

    if (changed) {
      broadcastUpdate();
    }
  } catch (err) {
    logger.error(
      "Error fetching batch save status:",
      err instanceof Error ? err : String(err)
    );
    // On error, re-queue the failed IDs for a later attempt.
    idsToCheck.forEach((id) => statusUpdateQueue.add(id));
  }
};

// --- React Hook ---

export const useSavedListings = () => {
  const { data: session } = useSession();
  const [, forceRender] = useState(0);

  // Subscribe this component instance to the global state updates
  useEffect(() => {
    const listener = () => forceRender((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const toggleSave = useCallback(
    async (listingId: string): Promise<void> => {
      if (!session?.user) {
        toast.error("You must be logged in to save listings.");
        return;
      }

      const originalStatus = savedStatusMap.get(listingId) || false;

      // Optimistic UI update
      savedStatusMap.set(listingId, !originalStatus);
      broadcastUpdate();

      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/saved/${listingId}/toggle`,
          {
            method: "POST",
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to toggle save status");
        }

        const data = await response.json();

        // Update with the definitive status from the server
        if (savedStatusMap.get(listingId) !== data.isSaved) {
          savedStatusMap.set(listingId, data.isSaved);
          broadcastUpdate();
        }
      } catch (err) {
        // Revert on error
        savedStatusMap.set(listingId, originalStatus);
        broadcastUpdate();
        toast.error("Failed to update saved status. Please try again.");
        logger.error(
          "Error in toggleSave:",
          err instanceof Error ? err : String(err)
        );
      }
    },
    [session]
  );

  const checkSavedStatus = useCallback(
    (listingId: string): boolean => {
      if (!session?.user) return false;

      const isSaved = savedStatusMap.get(listingId);

      // If status is not in our map, queue it for fetching
      if (isSaved === undefined) {
        if (!debounceTimer) {
          debounceTimer = setTimeout(() => processStatusQueue(session), 50);
        }
        statusUpdateQueue.add(listingId);
        return false; // Assume not saved until fetched
      }

      return isSaved;
    },
    [session]
  );

  const getSavedListings = useCallback(async (): Promise<Listing[]> => {
    if (!session?.user) return [];

    try {
      const response = await fetch(`http://localhost:3001/api/listings/saved`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch saved listings");
      }

      const data: Listing[] = await response.json();

      // When fetching the saved list, we have the ground truth.
      // We'll update our map to reflect this.
      const savedIds = new Set(data.map((l) => l.id));
      savedStatusMap.clear(); // Clear out old statuses
      savedIds.forEach((id) => savedStatusMap.set(id, true));

      broadcastUpdate();
      return data;
    } catch (err) {
      logger.error(
        "Error fetching saved listings:",
        err instanceof Error ? err : String(err)
      );
      return [];
    }
  }, [session]);

  return {
    toggleSave,
    checkSavedStatus,
    getSavedListings,
  };
};
