// frontend/src/hooks/useFeeds.ts
import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed"; // Ensure this path is correct
import { useSession } from "next-auth/react";
import logger from "@/utils/logger";

// API_BASE_URL setup (ensure this is correct for your environment)
const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

export interface FeedCreateData {
  name: string;
  craigslistUrl: string;
  sourceType?: string; // Optional, backend might default to 'craigslist'
}

export interface FeedUpdateData {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string;
}

// This interface should match the `feed` object part of the response from your backend's createNewFeed
interface BackendFeedResponseData {
  id: string;
  name: string;
  url: string; // This is craigslistUrl
  userId: string;
  sourceId: string;
  createdAt: string; // ISO Date string
  updatedAt: string; // ISO Date string
  // source: { type: string, name: string ... } // If backend includes source details
}

// The backend /api/feeds POST endpoint now returns { message, feed, listings }
interface CreateFeedApiResponse {
  message: string;
  feed: BackendFeedResponseData;
  listings: any[]; // You might want a type for these initial listings if you use them
}

interface UseFeedsReturn {
  feeds: Feed[];
  isLoading: boolean;
  isMutating: boolean; // Generic term for create/update/delete operations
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
  const [isLoading, setIsLoading] = useState(true); // For initial fetch
  const [isMutating, setIsMutating] = useState(false); // For CUD operations
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();

  const userId = session?.user?.id; // Assuming NextAuth session.user.id holds the backend CUID

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const mapBackendFeedToFrontend = (
    backendFeed: BackendFeedResponseData
  ): Feed => {
    return {
      id: backendFeed.id,
      name: backendFeed.name,
      craigslistUrl: backendFeed.url,
      // Assuming source is always Craigslist for this flow, or derive from backendFeed.source.type
      source: "Craigslist" as FeedSource,
      updatedAt: backendFeed.updatedAt,
      createdAt: backendFeed.createdAt,
      userId: backendFeed.userId,
    };
  };

  const fetchFeeds = useCallback(async () => {
    if (sessionStatus !== "authenticated" || !userId) {
      setFeeds([]);
      setIsLoading(false);
      return;
    }
    logger.info(
      `[useFeeds] Fetching feeds for user ID: ${userId} from ${API_BASE_URL}/feeds`
    );
    setIsLoading(true);
    clearError();

    try {
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "GET",
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to fetch feeds: ${response.statusText}`
        );
      }
      const data: BackendFeedResponseData[] = await response.json(); // Expecting an array of feed objects
      const mappedFeeds = data.map(mapBackendFeedToFrontend);
      setFeeds(
        mappedFeeds.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
    } catch (err: any) {
      logger.error("[useFeeds] Error fetching feeds:", err.message);
      setError(
        err.message || "An unknown error occurred while fetching feeds."
      );
      setFeeds([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId, clearError, sessionStatus]);

  useEffect(() => {
    if (sessionStatus === "authenticated" && userId) {
      fetchFeeds();
    } else if (sessionStatus === "unauthenticated") {
      setFeeds([]);
      setIsLoading(false);
    } else if (sessionStatus === "loading") {
      setIsLoading(true);
    }
  }, [fetchFeeds, sessionStatus, userId]);

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userId) {
      setError("You must be signed in to create a feed.");
      return null;
    }
    logger.info(
      `[useFeeds] Creating new feed: "${feedData.name}" for user ID: ${userId}`
    );
    setIsMutating(true);
    clearError();
    try {
      const payload = {
        name: feedData.name,
        craigslistUrl: feedData.craigslistUrl,
        // sourceType: feedData.sourceType || "craigslist", // Backend might default this
      };
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.error ||
            errorData.message ||
            `Failed to create feed: ${response.statusText}`
        );
      }
      const apiResponse: CreateFeedApiResponse = await response.json();
      logger.info(
        `[useFeeds] Feed "${apiResponse.feed.name}" (ID: ${apiResponse.feed.id}) created successfully.`
      );

      const newFeed = mapBackendFeedToFrontend(apiResponse.feed);
      setFeeds((prevFeeds) =>
        [newFeed, ...prevFeeds].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      // The initial listings are saved to DB by backend. /explore page will pick them up.
      // No need to handle apiResponse.listings here unless you want to immediately show them on /feeds page.
      return newFeed;
    } catch (err: any) {
      logger.error("[useFeeds] Error creating feed:", err.message);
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
      setError("You must be signed in to update a feed.");
      return null;
    }
    logger.info(`[useFeeds] Updating feed ID: ${feedActualId}`);
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedActualId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feedData),
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to update feed: ${response.statusText}`
        );
      }
      const updatedBackendFeed: BackendFeedResponseData = await response.json();
      const updatedFeed = mapBackendFeedToFrontend(updatedBackendFeed);
      setFeeds((prevFeeds) =>
        prevFeeds.map((f) => (f.id === feedActualId ? updatedFeed : f))
      );
      return updatedFeed;
    } catch (err: any) {
      logger.error(
        `[useFeeds] Error updating feed ID: ${feedActualId}:`,
        err.message
      );
      setError(err.message || "Unknown error updating feed.");
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const deleteFeed = async (feedActualId: string): Promise<boolean> => {
    if (sessionStatus !== "authenticated" || !userId) {
      setError("You must be signed in to delete a feed.");
      return false;
    }
    logger.info(`[useFeeds] Deleting feed ID: ${feedActualId}`);
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedActualId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok && response.status !== 204) {
        // 204 No Content is a success for DELETE
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to delete feed: ${response.statusText}`
        );
      }
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedActualId));
      return true;
    } catch (err: any) {
      logger.error(
        `[useFeeds] Error deleting feed ID: ${feedActualId}:`,
        err.message
      );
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
