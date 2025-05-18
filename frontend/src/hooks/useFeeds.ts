// frontend/src/hooks/useFeeds.ts
"use client";
import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession, signOut } from "next-auth/react";
import { useBackendSession } from "@/contexts/BackendSessionContext";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

export interface FeedCreateData {
  name: string;
  craigslistUrl: string;
  sourceType?: string; // Optional, backend might default or derive
}

export interface FeedUpdateData {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string; // Optional
}

// This interface should match the backend's individual feed object structure
interface BackendFeedResponseData {
  id: string;
  name: string;
  url: string; // This is the craigslistUrl or main source URL
  userId: string;
  sourceId: string;
  createdAt: string; // ISO Date string
  updatedAt: string; // ISO Date string
  source?: {
    // Assuming backend might send source details
    type?: string; // e.g., 'craigslist', 'facebook'
    name?: string;
    // any other relevant source fields
  };
  _count?: {
    // If you include counts, e.g., number of listings in a feed
    listings?: number;
  };
}

// For the POST /feeds endpoint response
interface CreateFeedApiResponse {
  message: string;
  feed: BackendFeedResponseData;
  listings: any[]; // Or a more specific type if you use these initial listings
}

interface UseFeedsReturn {
  feeds: Feed[];
  isLoading: boolean; // True when initially fetching or re-fetching feeds
  isMutating: boolean; // True during create, update, delete operations
  error: string | null;
  fetchFeeds: () => Promise<void>; // Function to manually trigger a re-fetch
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
  const [isLoading, setIsLoading] = useState(true); // Start true for initial load attempt
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();
  const { isBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();

  // Use the backendUserId that the context has confirmed as "ready"
  const activeBackendUserId = isBackendSessionReady
    ? currentReadyBackendUserId
    : null;

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const mapBackendFeedToFrontend = (
    backendFeed: BackendFeedResponseData
  ): Feed => {
    let sourceName: FeedSource = "Craigslist"; // Default
    if (backendFeed.source?.type) {
      if (backendFeed.source.type.toLowerCase() === "facebook") {
        sourceName = "Facebook";
      } else if (backendFeed.source.type.toLowerCase() === "craigslist") {
        sourceName = "Craigslist";
      } else {
        sourceName = backendFeed.source.type as FeedSource; // Cast if other types are possible
      }
    }

    return {
      id: backendFeed.id,
      name: backendFeed.name,
      craigslistUrl: backendFeed.url, // Assuming 'url' from backend is the craigslistUrl
      source: sourceName,
      updatedAt: backendFeed.updatedAt,
      createdAt: backendFeed.createdAt,
      userId: backendFeed.userId,
      // listingsCount: backendFeed._count?.listings || 0, // Example
    };
  };

  // Centralized error handler for API calls within this hook
  const handleApiError = useCallback((err: any, context: string) => {
    const errorMessage = err.message || `Unknown error in ${context}.`;
    logger.error(`[useFeeds] ${context} error:`, errorMessage, err);
    setError(errorMessage);
    if (err.status === 401 || err.status === 403) {
      logger.warn(
        `[useFeeds] Received ${err.status} during ${context}. User session is likely invalid. Forcing sign out.`
      );
      signOut({ callbackUrl: "/signin?error=SessionExpiredOrInvalid" });
    }
  }, []);

  const fetchFeeds = useCallback(async () => {
    if (
      sessionStatus !== "authenticated" ||
      !activeBackendUserId ||
      !isBackendSessionReady
    ) {
      logger.debug(
        `[useFeeds] Skipping fetchFeeds. sessionStatus: ${sessionStatus}, activeBackendUserId: ${activeBackendUserId}, isBackendSessionReady: ${isBackendSessionReady}`
      );
      setFeeds([]); // Clear feeds if conditions not met
      // Set loading based on whether we are waiting for session or backend readiness
      setIsLoading(
        sessionStatus === "loading" ||
          (sessionStatus === "authenticated" &&
            (!activeBackendUserId || !isBackendSessionReady))
      );
      return;
    }

    logger.info(
      `[useFeeds] Fetching feeds for user ID: ${activeBackendUserId}. Backend session ready: ${isBackendSessionReady}`
    );
    setIsLoading(true);
    clearError();

    try {
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "GET",
        credentials: "include", // Send cookies
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        // Create an error object that includes the status for handleApiError
        const err = new Error(
          errorData.message ||
            errorData.error ||
            `Failed to fetch feeds: ${response.statusText}`
        );
        (err as any).status = response.status; // Attach status
        throw err;
      }
      const data: BackendFeedResponseData[] = await response.json();
      const mappedFeeds = data.map(mapBackendFeedToFrontend);
      setFeeds(
        mappedFeeds.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
    } catch (err: any) {
      handleApiError(err, "fetchFeeds");
      setFeeds([]); // Clear feeds on error
    } finally {
      setIsLoading(false);
    }
  }, [
    activeBackendUserId,
    clearError,
    sessionStatus,
    isBackendSessionReady,
    handleApiError,
  ]);

  useEffect(() => {
    // This effect ensures feeds are fetched when the user session becomes fully ready
    // or when critical dependencies change.
    if (
      sessionStatus === "authenticated" &&
      activeBackendUserId &&
      isBackendSessionReady
    ) {
      logger.debug(
        "[useFeeds] useEffect: All conditions met, calling fetchFeeds."
      );
      fetchFeeds();
    } else {
      // If conditions are not met, ensure feeds are cleared and loading state is appropriate
      if (feeds.length > 0) {
        // Only clear if there was something to clear
        logger.debug(
          "[useFeeds] useEffect: Conditions not met, clearing feeds."
        );
        setFeeds([]);
      }
      setIsLoading(
        sessionStatus === "loading" ||
          (sessionStatus === "authenticated" &&
            (!activeBackendUserId || !isBackendSessionReady))
      );
    }
  }, [fetchFeeds, sessionStatus, activeBackendUserId, isBackendSessionReady]); // Add feeds.length to deps? No, fetchFeeds is stable.

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (
      sessionStatus !== "authenticated" ||
      !activeBackendUserId ||
      !isBackendSessionReady
    ) {
      setError(
        "User not authenticated or backend session not ready to create feed."
      );
      return null;
    }
    logger.info(
      `[useFeeds] Creating new feed: "${feedData.name}" for user ID: ${activeBackendUserId}`
    );
    setIsMutating(true);
    clearError();
    try {
      const payload = {
        name: feedData.name,
        craigslistUrl: feedData.craigslistUrl,
        // sourceType: feedData.sourceType || "craigslist", // Backend can default this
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
        const err = new Error(
          errorData.error ||
            errorData.message ||
            `Failed to create feed: ${response.statusText}`
        );
        (err as any).status = response.status;
        throw err;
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
      return newFeed;
    } catch (err: any) {
      handleApiError(err, "createFeed");
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const updateFeed = async (
    feedId: string,
    feedData: FeedUpdateData
  ): Promise<Feed | null> => {
    if (
      sessionStatus !== "authenticated" ||
      !activeBackendUserId ||
      !isBackendSessionReady
    ) {
      setError(
        "User not authenticated or backend session not ready to update feed."
      );
      return null;
    }
    logger.info(`[useFeeds] Updating feed ID: ${feedId}`);
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feedData),
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        const err = new Error(
          errorData.message ||
            errorData.error ||
            `Failed to update feed: ${response.statusText}`
        );
        (err as any).status = response.status;
        throw err;
      }
      const updatedBackendFeed: BackendFeedResponseData = await response.json();
      const updatedFeed = mapBackendFeedToFrontend(updatedBackendFeed);
      setFeeds((prevFeeds) =>
        prevFeeds.map((f) => (f.id === feedId ? updatedFeed : f))
      );
      return updatedFeed;
    } catch (err: any) {
      handleApiError(err, `updateFeed (ID: ${feedId})`);
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const deleteFeed = async (feedId: string): Promise<boolean> => {
    if (
      sessionStatus !== "authenticated" ||
      !activeBackendUserId ||
      !isBackendSessionReady
    ) {
      setError(
        "User not authenticated or backend session not ready to delete feed."
      );
      return false;
    }
    logger.info(`[useFeeds] Deleting feed ID: ${feedId}`);
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok && response.status !== 204) {
        // 204 No Content is a success for DELETE
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        const err = new Error(
          errorData.message ||
            errorData.error ||
            `Failed to delete feed: ${response.statusText}`
        );
        (err as any).status = response.status;
        throw err;
      }
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedId));
      return true;
    } catch (err: any) {
      handleApiError(err, `deleteFeed (ID: ${feedId})`);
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
