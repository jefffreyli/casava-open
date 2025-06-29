// frontend/src/hooks/useFeeds.ts
"use client";
import { useState, useCallback, useEffect, useMemo } from "react";
import { Feed, FeedSource, InitialScrapeStatusType } from "@/types/feed";
import { useSession, signOut } from "next-auth/react";
import { useBackendSession } from "@/contexts/BackendSessionContext";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

export interface FeedCreateData {
  name: string;
  destination: string;
}

export interface FeedUpdateData {
  name?: string;
  destination?: string;
  cronEnabled?: boolean;
  cronSchedule?: string;
}

interface BackendFeedResponseData {
  id: string;
  name: string;
  url: string;
  userId: string;
  sourceId: string;
  createdAt: string;
  updatedAt: string;
  source?: {
    type?: string;
    name?: string;
  };
  _count?: {
    listings?: number;
  };
  initialScrapeStatus?: InitialScrapeStatusType;
  initialScrapeProgress?: number | null;
  initialScrapeMessage?: string | null;
  cronEnabled?: boolean;
  cronSchedule?: string | null;
  lastScrapedAt?: string | null;
  nextScrapeAt?: string | null;
  scrapeStatus?: string;
  lastScrapeError?: string | null;
}

interface CreateFeedApiResponse {
  message: string;
  feed: BackendFeedResponseData;
  feeds?: BackendFeedResponseData[]; // Multiple feeds for city-based sharing
  listings?: unknown[];
  isNewCity?: boolean; // Whether this is a new city or existing
  existingListings?: number; // Number of existing listings available
}

interface ApiError extends Error {
  status?: number;
}

interface UseFeedsReturn {
  feeds: Feed[];
  feedsCacheKey: string | null;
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

const POLLING_INTERVAL_MS = 7000;

export default function useFeeds(): UseFeedsReturn {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { status: sessionStatus } = useSession();
  const { isBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();

  const activeBackendUserId = isBackendSessionReady
    ? currentReadyBackendUserId
    : null;

  const feedsCacheKey = useMemo(() => {
    if (
      sessionStatus !== "authenticated" ||
      !activeBackendUserId ||
      feeds.length === 0
    ) {
      return null;
    }
    const feedIds = feeds
      .map((f) => f.id)
      .sort()
      .join(",");
    return `feedsState-user-${activeBackendUserId}-ids-${feedIds}`;
  }, [feeds, activeBackendUserId, sessionStatus]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const mapBackendFeedToFrontend = (
    backendFeed: BackendFeedResponseData
  ): Feed => {
    let sourceName: FeedSource = "Craigslist";
    if (backendFeed.source?.type) {
      if (
        backendFeed.source.type.toLowerCase() === "facebook" ||
        backendFeed.source.type.toLowerCase() === "facebook-apify"
      ) {
        sourceName = "Facebook";
      } else if (backendFeed.source.type.toLowerCase() === "craigslist") {
        sourceName = "Craigslist";
      } else if (backendFeed.source.type.toLowerCase() === "airbnb") {
        sourceName = "Airbnb";
      } else if (backendFeed.source.type.toLowerCase() === "rednote") {
        sourceName = "RedNote";
      } else {
        sourceName = backendFeed.source.type as FeedSource;
      }
    }

    return {
      id: backendFeed.id,
      name: backendFeed.name,
      craigslistUrl: backendFeed.url,
      source: sourceName,
      updatedAt: backendFeed.updatedAt,
      createdAt: backendFeed.createdAt,
      userId: backendFeed.userId,
      initialScrapeStatus: backendFeed.initialScrapeStatus,
      initialScrapeProgress: backendFeed.initialScrapeProgress,
      initialScrapeMessage: backendFeed.initialScrapeMessage,
      cronEnabled: backendFeed.cronEnabled,
      cronSchedule: backendFeed.cronSchedule,
      lastScrapedAt: backendFeed.lastScrapedAt,
      nextScrapeAt: backendFeed.nextScrapeAt,
      scrapeStatus: backendFeed.scrapeStatus,
      lastScrapeError: backendFeed.lastScrapeError,
    };
  };

  const handleApiError = useCallback((err: ApiError, context: string) => {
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

  const fetchFeeds = useCallback(
    async (isPollingCall: boolean = false) => {
      if (sessionStatus !== "authenticated" || !activeBackendUserId) {
        if (!isPollingCall) {
          logger.debug(
            `[useFeeds] Skipping fetchFeeds. sessionStatus: ${sessionStatus}, activeBackendUserId: ${activeBackendUserId}`
          );
          setFeeds([]);
          setIsLoading(
            sessionStatus === "loading" ||
              (sessionStatus === "authenticated" && !activeBackendUserId)
          );
        }
        return;
      }

      if (!isPollingCall) {
        logger.info(
          `[useFeeds] Fetching feeds for user ID: ${activeBackendUserId}`
        );
        setIsLoading(true);
      }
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
          const err = new Error(
            errorData.message ||
              errorData.error ||
              `Failed to fetch feeds: ${response.statusText}`
          ) as ApiError;
          err.status = response.status;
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
      } catch (err: unknown) {
        handleApiError(err as ApiError, "fetchFeeds");
        if (!isPollingCall) setFeeds([]);
      } finally {
        if (!isPollingCall) setIsLoading(false);
      }
    },
    [activeBackendUserId, clearError, sessionStatus, handleApiError]
  );

  useEffect(() => {
    if (
      sessionStatus === "authenticated" &&
      activeBackendUserId &&
      isBackendSessionReady
    ) {
      fetchFeeds();
    } else {
      if (feeds.length > 0) setFeeds([]);
      setIsLoading(
        sessionStatus === "loading" ||
          (sessionStatus === "authenticated" &&
            (!activeBackendUserId || !isBackendSessionReady))
      );
    }
  }, [
    fetchFeeds,
    sessionStatus,
    activeBackendUserId,
    isBackendSessionReady,
    feeds.length,
  ]);

  useEffect(() => {
    let intervalId: NodeJS.Timeout | undefined;
    const activeProcessingFeeds = feeds.some(
      (f) =>
        f.initialScrapeStatus &&
        [
          "PENDING",
          "FETCHING_LISTINGS",
          "PROCESSING_LISTINGS",
          "SAVING_LISTINGS",
        ].includes(f.initialScrapeStatus)
    );

    if (
      activeProcessingFeeds &&
      isBackendSessionReady &&
      sessionStatus === "authenticated"
    ) {
      logger.debug(
        "[useFeeds] Active initial scrapes detected, starting polling."
      );
      intervalId = setInterval(() => {
        logger.debug(
          "[useFeeds] Polling for feed status updates due to active initial scrapes."
        );
        fetchFeeds(true);
      }, POLLING_INTERVAL_MS);
    } else {
      logger.debug(
        "[useFeeds] No active initial scrapes or session not ready, polling stopped/not started."
      );
    }
    return () => {
      if (intervalId) {
        logger.debug("[useFeeds] Clearing feed status polling interval.");
        clearInterval(intervalId);
      }
    };
  }, [feeds, fetchFeeds, isBackendSessionReady, sessionStatus, feeds.length]);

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
        destination: feedData.destination,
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
        ) as ApiError;
        err.status = response.status;
        throw err;
      }
      const apiResponse: CreateFeedApiResponse = await response.json();

      if (apiResponse.isNewCity === false) {
        // Existing feeds found - user now has access to them
        logger.info(
          `[useFeeds] User granted access to existing feeds for "${
            feedData.destination
          }". Found ${apiResponse.feeds?.length || 1} feeds with ${
            apiResponse.existingListings || 0
          } listings.`
        );

        // Update feeds list with all accessible feeds for this city
        const accessibleFeeds = (apiResponse.feeds || [apiResponse.feed]).map(
          mapBackendFeedToFrontend
        );
        setFeeds((prevFeeds) => {
          // Add new feeds to the list, avoiding duplicates
          const existingIds = new Set(prevFeeds.map((f) => f.id));
          const newFeeds = accessibleFeeds.filter(
            (f) => !existingIds.has(f.id)
          );
          return [...newFeeds, ...prevFeeds].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });

        return accessibleFeeds[0]; // Return the primary feed
      } else {
        // New city - feeds are being created and processed
        logger.info(
          `[useFeeds] Feed creation for "${apiResponse.feed.name}" (ID: ${apiResponse.feed.id}) initiated. Status: ${apiResponse.feed.initialScrapeStatus}`
        );

        const newFeed = mapBackendFeedToFrontend(apiResponse.feed);
        setFeeds((prevFeeds) =>
          [newFeed, ...prevFeeds].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
        );
        return newFeed;
      }
    } catch (err: unknown) {
      handleApiError(err as ApiError, "createFeed");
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
        ) as ApiError;
        err.status = response.status;
        throw err;
      }
      const updatedBackendFeed: BackendFeedResponseData = await response.json();
      const updatedFeed = mapBackendFeedToFrontend(updatedBackendFeed);
      setFeeds((prevFeeds) =>
        prevFeeds.map((f) => (f.id === feedId ? updatedFeed : f))
      );
      return updatedFeed;
    } catch (err: unknown) {
      handleApiError(err as ApiError, `updateFeed (ID: ${feedId})`);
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
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        const err = new Error(
          errorData.message ||
            errorData.error ||
            `Failed to delete feed: ${response.statusText}`
        ) as ApiError;
        err.status = response.status;
        throw err;
      }
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedId));
      return true;
    } catch (err: unknown) {
      handleApiError(err as ApiError, `deleteFeed (ID: ${feedId})`);
      return false;
    } finally {
      setIsMutating(false);
    }
  };

  return {
    feeds,
    feedsCacheKey,
    isLoading,
    isMutating,
    error,
    fetchFeeds: () => fetchFeeds(false),
    createFeed,
    updateFeed,
    deleteFeed,
    clearError,
  };
}
