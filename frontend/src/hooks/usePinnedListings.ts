import { useState, useCallback, useEffect, useRef } from "react";
import { useSession, SessionContextValue } from "next-auth/react";
import { Listing, PinnedListing } from "@/types";
import { toast } from "sonner";
import logger from "@/utils/logger";
import { PINNED_LISTINGS_CONFIG } from "@/constants/pinnedListings";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

// --- Module-level global state and logic ---

const pinnedStatusMap = new Map<string, { isPinned: boolean; rank?: number }>();
const statusUpdateQueue = new Set<string>();
let debounceTimer: NodeJS.Timeout | null = null;
const listeners = new Set<() => void>();
let isProcessingQueue = false; // Prevent concurrent processing

const broadcastUpdate = () => {
  listeners.forEach((listener) => listener());
};

const processStatusQueue = async (session: SessionContextValue["data"]) => {
  if (statusUpdateQueue.size === 0 || !session?.user || isProcessingQueue) {
    return;
  }

  isProcessingQueue = true;
  const idsToCheck = [...statusUpdateQueue];
  statusUpdateQueue.clear();
  debounceTimer = null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/listings/pinned/batch/pin/status`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ listingIds: idsToCheck }),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Batch pin status check failed with status: ${response.status}`
      );
    }

    const statuses = await response.json();
    let changed = false;
    for (const id of idsToCheck) {
      const newStatus = statuses[id] || { isPinned: false };
      const currentStatus = pinnedStatusMap.get(id);

      if (
        currentStatus?.isPinned !== newStatus.isPinned ||
        currentStatus?.rank !== newStatus.rank
      ) {
        pinnedStatusMap.set(id, newStatus);
        changed = true;
      }
    }

    if (changed) {
      broadcastUpdate();
    }
  } catch (err) {
    logger.error(
      "Error fetching batch pin status:",
      err instanceof Error ? err : String(err)
    );
    // On error, re-queue the failed IDs for a later attempt.
    idsToCheck.forEach((id) => statusUpdateQueue.add(id));
  } finally {
    isProcessingQueue = false;
  }
};

// --- React Hook ---

export const usePinnedListings = () => {
  const { data: session } = useSession();
  const [refreshTrigger, forceRender] = useState(0);

  // Use ref to maintain stable session reference
  const sessionRef = useRef(session);

  // Update ref when session changes
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Subscribe this component instance to the global state updates
  useEffect(() => {
    const listener = () => forceRender((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    };
  }, []);

  const pinListing = useCallback(
    async (listingId: string, rank?: number): Promise<boolean> => {
      const currentSession = sessionRef.current;
      if (!currentSession?.user) {
        toast.error("You must be logged in to pin listings.");
        return false;
      }

      const originalStatus = pinnedStatusMap.get(listingId) || {
        isPinned: false,
      };

      // Optimistic UI update
      pinnedStatusMap.set(listingId, { isPinned: true, rank });
      broadcastUpdate();

      try {
        const response = await fetch(
          `${API_BASE_URL}/listings/pinned/${listingId}/pin`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ rank }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));

          if (errorData.code === "MAX_PINS_REACHED") {
            toast.error(
              "You can only pin up to 3 listings. Please remove one first."
            );
          } else {
            toast.error(errorData.message || "Failed to pin listing");
          }

          // Revert on error
          pinnedStatusMap.set(listingId, originalStatus);
          broadcastUpdate();
          return false;
        }

        const data = await response.json();

        // Update with the definitive status from the server
        if (data.pinnedListing) {
          pinnedStatusMap.set(listingId, {
            isPinned: true,
            rank: data.pinnedListing.rank,
          });
          broadcastUpdate();
          toast.success("Listing pinned successfully!");
        }

        return true;
      } catch (err) {
        // Revert on error
        pinnedStatusMap.set(listingId, originalStatus);
        broadcastUpdate();
        toast.error("Failed to pin listing. Please try again.");
        logger.error(
          "Error in pinListing:",
          err instanceof Error ? err : String(err)
        );
        return false;
      }
    },
    [] // Empty dependency array - function is now stable
  );

  const unpinListing = useCallback(
    async (listingId: string): Promise<boolean> => {
      const currentSession = sessionRef.current;
      if (!currentSession?.user) {
        toast.error("You must be logged in to unpin listings.");
        return false;
      }

      const originalStatus = pinnedStatusMap.get(listingId) || {
        isPinned: false,
      };

      // Optimistic UI update
      pinnedStatusMap.set(listingId, { isPinned: false });
      broadcastUpdate();

      try {
        const response = await fetch(
          `${API_BASE_URL}/listings/pinned/${listingId}/pin`,
          {
            method: "DELETE",
            credentials: "include",
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));

          // Handle the case where the listing wasn't actually pinned in the backend
          // but the frontend thought it was (state sync issue)
          if (
            response.status === 404 &&
            errorData.message?.includes("not found")
          ) {
            logger.warn(
              `Frontend state out of sync - listing ${listingId} not actually pinned in backend`
            );
            // Don't revert the optimistic update since the listing wasn't actually pinned
            return true;
          }

          // Revert on error
          pinnedStatusMap.set(listingId, originalStatus);
          broadcastUpdate();
          toast.error(errorData.message || "Failed to unpin listing");
          return false;
        }

        toast.success("Listing unpinned successfully!");
        return true;
      } catch (err) {
        // Revert on error
        pinnedStatusMap.set(listingId, originalStatus);
        broadcastUpdate();
        toast.error("Failed to unpin listing. Please try again.");
        logger.error(
          "Error in unpinListing:",
          err instanceof Error ? err : String(err)
        );
        return false;
      }
    },
    [] // Empty dependency array - function is now stable
  );

  const checkPinnedStatus = useCallback(
    (listingId: string): { isPinned: boolean; rank?: number } => {
      const currentSession = sessionRef.current;
      if (!currentSession?.user) return { isPinned: false };

      const status = pinnedStatusMap.get(listingId);

      // If status is not in our map, queue it for fetching
      if (status === undefined) {
        if (!debounceTimer) {
          debounceTimer = setTimeout(
            () => processStatusQueue(currentSession),
            PINNED_LISTINGS_CONFIG.DEBOUNCE_DELAY_MS
          );
        }
        statusUpdateQueue.add(listingId);
        return { isPinned: false }; // Assume not pinned until fetched
      }

      return status;
    },
    [] // Empty dependency array - function is now stable
  );

  const getPinnedListings = useCallback(async (): Promise<Listing[]> => {
    console.log("[getPinnedListings] Starting fetch...");
    const currentSession = sessionRef.current;
    console.log("[getPinnedListings] Session status:", !!currentSession?.user);
    console.log("[getPinnedListings] Session user:", currentSession?.user);

    if (!currentSession?.user) {
      console.log(
        "[getPinnedListings] No user session, returning empty pinned listings"
      );
      logger.debug("No user session, returning empty pinned listings");
      return [];
    }

    try {
      console.log(
        "[getPinnedListings] Making fetch request to:",
        `${API_BASE_URL}/listings/pinned`
      );

      const response = await fetch(`${API_BASE_URL}/listings/pinned`, {
        credentials: "include",
      });

      console.log("[getPinnedListings] Response status:", response.status);
      console.log("[getPinnedListings] Response ok:", response.ok);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage =
          errorData.message ||
          `HTTP ${response.status}: ${response.statusText}`;

        console.log("[getPinnedListings] Error response:", errorMessage);
        console.log("[getPinnedListings] Error data:", errorData);

        if (response.status === 401) {
          console.log(
            "[getPinnedListings] Authentication required for pinned listings"
          );
          logger.debug("Authentication required for pinned listings");
          return []; // Return empty array for auth errors - user might not be logged in properly
        }

        logger.error("Error fetching pinned listings:", errorMessage);
        return [];
      }

      const data = await response.json();
      console.log("[getPinnedListings] Success response data:", data);

      const listings: Listing[] = data.listings || [];
      console.log("[getPinnedListings] Parsed listings:", listings.length);

      // When fetching the pinned list, we have the ground truth.
      // Update our map to reflect this.
      pinnedStatusMap.clear(); // Clear out old statuses
      listings.forEach((listing) => {
        console.log(
          "[getPinnedListings] Setting pinned status for:",
          listing.id,
          "rank:",
          (listing as PinnedListing).pinRank
        );
        pinnedStatusMap.set(listing.id, {
          isPinned: true,
          rank: (listing as PinnedListing).pinRank,
        });
      });

      broadcastUpdate();
      console.log("[getPinnedListings] Returning", listings.length, "listings");
      return listings;
    } catch (err) {
      console.error("[getPinnedListings] Catch block error:", err);
      logger.error(
        "Error fetching pinned listings:",
        err instanceof Error ? err.message : String(err)
      );
      return [];
    }
  }, []); // Empty dependency array - function is now stable

  const reorderPinnedListings = useCallback(
    async (
      listingRanks: { listingId: string; rank: number }[]
    ): Promise<boolean> => {
      const currentSession = sessionRef.current;
      if (!currentSession?.user) {
        toast.error("You must be logged in to reorder pinned listings.");
        return false;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/listings/pinned/reorder`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ listingRanks }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          toast.error(errorData.message || "Failed to reorder pinned listings");
          return false;
        }

        // Update local state
        listingRanks.forEach(({ listingId, rank }) => {
          const currentStatus = pinnedStatusMap.get(listingId);
          if (currentStatus) {
            pinnedStatusMap.set(listingId, { ...currentStatus, rank });
          }
        });
        broadcastUpdate();

        toast.success("Pinned listings reordered successfully!");
        return true;
      } catch (err) {
        toast.error("Failed to reorder pinned listings. Please try again.");
        logger.error(
          "Error in reorderPinnedListings:",
          err instanceof Error ? err : String(err)
        );
        return false;
      }
    },
    [] // Empty dependency array - function is now stable
  );

  const replaceAllPinnedListings = useCallback(
    async (listingIds: string[]): Promise<boolean> => {
      const currentSession = sessionRef.current;
      if (!currentSession?.user) {
        toast.error("You must be logged in to pin listings.");
        return false;
      }

      try {
        const response = await fetch(
          `${API_BASE_URL}/listings/pinned/replace-all`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ listingIds }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          toast.error(errorData.message || "Failed to save top 3 listings");
          return false;
        }

        const data = await response.json();

        // Clear existing and update with new pinned listings
        pinnedStatusMap.clear();

        if (data.listings) {
          data.listings.forEach((listing: PinnedListing) => {
            pinnedStatusMap.set(listing.id, {
              isPinned: true,
              rank: listing.pinRank,
            });
          });
        }

        broadcastUpdate();
        toast.success("Your top 3 listings have been saved!");
        return true;
      } catch (err) {
        toast.error("Failed to save top 3 listings. Please try again.");
        logger.error(
          "Error in replaceAllPinnedListings:",
          err instanceof Error ? err : String(err)
        );
        return false;
      }
    },
    [] // Empty dependency array - function is now stable
  );

  return {
    pinListing,
    unpinListing,
    checkPinnedStatus,
    getPinnedListings,
    reorderPinnedListings,
    replaceAllPinnedListings,
    refreshTrigger,
  };
};
