// frontend/src/hooks/useFeeds.ts
import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession } from "next-auth/react";

const logger = {
  info: (...args: any[]) => console.log("[useFeeds]", ...args),
  warn: (...args: any[]) => console.warn("[useFeeds]", ...args),
  error: (...args: any[]) => console.error("[useFeeds]", ...args),
  debug: (...args: any[]) => console.debug("[useFeeds]", ...args),
};

// Updated API_BASE_URL logic
const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api"; // Fallback, should be set for prod

const API_BASE_URL = IS_DEV
  ? "/api/backend" // Use proxied path for development
  : PROD_API_URL; // Use actual backend URL for production

export interface FeedCreateData {
  name: string;
  craigslistUrl: string;
  sourceType?: string;
}

export interface FeedUpdateData {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string;
}

interface ApiResponse {
  id: string;
  name: string;
  craigslistUrl: string;
  sourceType: string;
  updatedAt: string;
  createdAt: string;
  feedId: string;
  userId: string;
}

interface UseFeedsReturn {
  feeds: Feed[];
  isLoading: boolean;
  isMutating: boolean;
  error: string | null;
  fetchFeeds: () => Promise<void>;
  createFeed: (feedData: FeedCreateData) => Promise<Feed | null>;
  updateFeed: (
    feedId: string,
    feedData: FeedUpdateData
  ) => Promise<Feed | null>;
  deleteFeed: (feedId: string) => Promise<boolean>;
  clearError: () => void;
}

export default function useFeeds(): UseFeedsReturn {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();

  const userId = session?.user?.id;
  logger.debug("useFeeds hook initialized.", { sessionStatus, userId });

  const clearError = useCallback(() => {
    logger.debug("Clearing error state.");
    setError(null);
  }, []);

  const fetchFeeds = useCallback(async () => {
    if (sessionStatus === "loading") {
      logger.info("Session loading, deferring fetchFeeds.");
      setIsLoading(true);
      return;
    }
    if (sessionStatus !== "authenticated" || !userId) {
      logger.warn(
        "Not authenticated or userId missing, cannot fetch feeds. Clearing feeds."
      );
      setFeeds([]);
      setIsLoading(false);
      return;
    }

    logger.info(
      `Workspaceing feeds for user ID: ${userId} from ${API_BASE_URL}/feeds`
    );
    setIsLoading(true);
    clearError();

    try {
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "GET",
        credentials: "include", // Important for sending cookies even with proxy
      });
      logger.debug(`Workspace feeds response status: ${response.status}`);

      if (!response.ok) {
        if (response.status === 401) {
          logger.warn(
            "Fetch feeds returned 401. Session might be invalid or backend token expired."
          );
        }
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to fetch feeds: ${response.statusText}`
        );
      }

      const data: ApiResponse[] = await response.json();
      logger.info(`Successfully fetched ${data.length} feeds.`);
      const mappedFeeds = data.map((feedFromApi) => ({
        id: feedFromApi.id,
        name: feedFromApi.name,
        craigslistUrl: feedFromApi.craigslistUrl,
        source: (feedFromApi.sourceType as FeedSource) || "Craigslist",
        updatedAt: feedFromApi.updatedAt,
        createdAt: feedFromApi.createdAt,
        feedId: feedFromApi.feedId,
        userId: feedFromApi.userId,
      }));
      setFeeds(mappedFeeds);
    } catch (err: any) {
      logger.error("Error fetching feeds:", err.message);
      setError(
        err.message || "An unknown error occurred while fetching feeds."
      );
      setFeeds([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId, clearError, sessionStatus]);

  useEffect(() => {
    logger.debug(
      `useEffect in useFeeds triggered. Session status: ${sessionStatus}, User ID: ${userId}`
    );
    if (sessionStatus === "authenticated" && userId) {
      fetchFeeds();
    } else if (sessionStatus === "unauthenticated") {
      logger.info(
        "User unauthenticated, clearing feeds and setting loading to false."
      );
      setFeeds([]);
      setIsLoading(false);
    } else if (sessionStatus === "loading") {
      logger.info(
        "Session still loading, fetchFeeds will be called once authenticated."
      );
      setIsLoading(true);
    }
  }, [fetchFeeds, sessionStatus, userId]);

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userId) {
      logger.warn("Attempted to create feed while not authenticated.");
      setError("You must be signed in to create a feed.");
      return null;
    }
    logger.info(
      `Creating new feed: "${feedData.name}" for user ID: ${userId} at ${API_BASE_URL}/feeds`
    );
    setIsMutating(true);
    clearError();
    try {
      const payload = { ...feedData };

      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include", // Important for sending cookies even with proxy
      });
      logger.debug(`Create feed response status: ${response.status}`);

      if (!response.ok) {
        if (response.status === 401) logger.warn("Create feed returned 401.");
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to create feed: ${response.statusText}`
        );
      }
      const newFeedFromApi: ApiResponse = await response.json();
      logger.info(
        `Feed "${newFeedFromApi.name}" (ID: ${newFeedFromApi.id}) created successfully.`
      );
      const newFeed: Feed = {
        id: newFeedFromApi.id,
        name: newFeedFromApi.name,
        craigslistUrl: newFeedFromApi.craigslistUrl,
        source: (newFeedFromApi.sourceType as FeedSource) || "Craigslist",
        updatedAt: newFeedFromApi.updatedAt,
        createdAt: newFeedFromApi.createdAt,
        feedId: newFeedFromApi.feedId,
        userId: newFeedFromApi.userId,
      };
      setFeeds((prevFeeds) =>
        [newFeed, ...prevFeeds].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      return newFeed;
    } catch (err: any) {
      logger.error("Error creating feed:", err.message);
      setError(err.message || "Unknown error creating feed.");
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const updateFeed = async (
    feedActualId: string,
    feedData: FeedUpdateData
  ): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userId) {
      logger.warn(
        `Attempted to update feed ID: ${feedActualId} while not authenticated.`
      );
      setError("You must be signed in to update a feed.");
      return null;
    }
    logger.info(
      `Updating feed ID: ${feedActualId} for user ID: ${userId} at ${API_BASE_URL}/feeds/${feedActualId}`
    );
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedActualId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feedData),
        credentials: "include", // Important for sending cookies even with proxy
      });
      logger.debug(`Update feed response status: ${response.status}`);

      if (!response.ok) {
        if (response.status === 401)
          logger.warn(`Update feed ID: ${feedActualId} returned 401.`);
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to update feed: ${response.statusText}`
        );
      }
      const updatedFeedFromApi: ApiResponse = await response.json();
      logger.info(`Feed ID: ${updatedFeedFromApi.id} updated successfully.`);
      const updatedFeed: Feed = {
        id: updatedFeedFromApi.id,
        name: updatedFeedFromApi.name,
        craigslistUrl: updatedFeedFromApi.craigslistUrl,
        source: (updatedFeedFromApi.sourceType as FeedSource) || "Craigslist",
        updatedAt: updatedFeedFromApi.updatedAt,
        createdAt: updatedFeedFromApi.createdAt,
        feedId: updatedFeedFromApi.feedId,
        userId: updatedFeedFromApi.userId,
      };
      setFeeds((prevFeeds) =>
        prevFeeds.map((f) => (f.id === feedActualId ? updatedFeed : f))
      );
      return updatedFeed;
    } catch (err: any) {
      logger.error(`Error updating feed ID: ${feedActualId}:`, err.message);
      setError(err.message || "Unknown error updating feed.");
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const deleteFeed = async (feedActualId: string): Promise<boolean> => {
    if (sessionStatus !== "authenticated" || !userId) {
      logger.warn(
        `Attempted to delete feed ID: ${feedActualId} while not authenticated.`
      );
      setError("You must be signed in to delete a feed.");
      return false;
    }
    logger.info(
      `Deleting feed ID: ${feedActualId} for user ID: ${userId} at ${API_BASE_URL}/feeds/${feedActualId}`
    );
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedActualId}`, {
        method: "DELETE",
        credentials: "include", // Important for sending cookies even with proxy
      });
      logger.debug(`Delete feed response status: ${response.status}`);

      if (!response.ok && response.status !== 204) {
        if (response.status === 401)
          logger.warn(`Delete feed ID: ${feedActualId} returned 401.`);
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to delete feed: ${response.statusText}`
        );
      }
      logger.info(`Feed ID: ${feedActualId} deleted successfully.`);
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedActualId));
      return true;
    } catch (err: any) {
      logger.error(`Error deleting feed ID: ${feedActualId}:`, err.message);
      setError(err.message || "Unknown error deleting feed.");
      return false;
    } finally {
      setIsMutating(false);
    }
  };

  return {
    feeds,
    isLoading,
    isMutating,
    error,
    fetchFeeds,
    createFeed,
    updateFeed,
    deleteFeed,
    clearError,
  };
}
