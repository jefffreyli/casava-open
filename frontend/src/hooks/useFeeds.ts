// frontend/src/hooks/useFeeds.ts
"use client";

import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession } from "next-auth/react";
import {
  getAccessToken,
  refreshToken, // refreshToken is called by getAccessToken internally
  clearTokens,
  redirectToAuthorize,
} from "@/lib/oauthClient";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";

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

const makeAuthenticatedRequest = async (
  url: string,
  options: RequestInit,
  userIdForOAuth: string // This is the CUID for getAccessToken/refreshToken calls
): Promise<Response> => {
  let accessToken = await getAccessToken(userIdForOAuth);

  if (!accessToken) {
    console.warn(
      "[useFeeds] makeAuthenticatedRequest: No access token obtained; redirection likely occurred or userId was missing."
    );
    throw new Error("Authentication process initiated or token unavailable.");
  }

  const makeRequestInternal = async (token: string) => {
    console.log("[useFeeds] Making authenticated request:", {
      url,
      method: options.method || "GET",
      hasToken: !!token,
    });

    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
      credentials: "omit",
    });
  };

  let response = await makeRequestInternal(accessToken);

  // Only attempt refresh on 401. Other errors (403, 500) are not token expiry issues.
  if (response.status === 401) {
    console.log(
      "[useFeeds] Received 401. Attempting token refresh via getAccessToken logic."
    );
    try {
      // Clear tokens to force a fresh token fetch
      clearTokens();
      accessToken = await getAccessToken(userIdForOAuth);

      if (!accessToken) {
        console.log(
          "[useFeeds] Token refresh failed or re-authentication initiated."
        );
        throw new Error("Authentication process initiated");
      }

      console.log(
        "[useFeeds] Token refreshed successfully. Retrying request..."
      );
      response = await makeRequestInternal(accessToken);

      if (response.status === 401) {
        console.error("[useFeeds] Request still failing after token refresh");
        throw new Error("Authentication failed even after token refresh");
      }
    } catch (error) {
      console.error("[useFeeds] Error during token refresh:", error);
      if (
        error instanceof Error &&
        error.message === "Authentication process initiated"
      ) {
        throw error; // Let the UI handle the redirect
      }
      throw new Error("Failed to refresh authentication token");
    }
  }

  if (!response.ok) {
    console.error("[useFeeds] Request failed:", {
      status: response.status,
      statusText: response.statusText,
      url,
    });
    throw new Error(`Request failed: ${response.statusText}`);
  }

  return response;
};

export default function useFeeds(): UseFeedsReturn {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();

  const userIdForOAuth = (session?.user as any)?.id;

  console.log("[Auth Flow] NextAuth Session CUID:", {
    userIdForOAuth,
    sessionStatus,
    hasSession: !!session,
    hasUser: !!session?.user,
  });

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const fetchFeeds = useCallback(async () => {
    if (sessionStatus === "loading") {
      console.log("[useFeeds] Session loading, deferring fetchFeeds.");
      return;
    }
    if (sessionStatus === "unauthenticated" || !userIdForOAuth) {
      console.log(
        "[useFeeds] Not authenticated or CUID missing, cannot fetch feeds."
      );
      setFeeds([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    clearError();
    try {
      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds`,
        { method: "GET" },
        userIdForOAuth
      );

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

      const data: any[] = await response.json();
      setFeeds(
        data.map((feedFromApi) => ({
          id: feedFromApi.id,
          name: feedFromApi.name,
          craigslistUrl: feedFromApi.craigslistUrl,
          source: (feedFromApi.sourceType as FeedSource) || "Craigslist",
          updatedAt: feedFromApi.updatedAt,
          createdAt: feedFromApi.createdAt,
          feedId: feedFromApi.feedId,
          userId: feedFromApi.userId,
        }))
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "An unknown error fetching feeds.";
      if (!errorMessage.includes("Authentication process initiated")) {
        // Don't show error if it's just a redirect
        console.error("useFeeds - fetchFeeds error:", errorMessage);
        setError(errorMessage);
      }
      setFeeds([]);
    } finally {
      setIsLoading(false);
    }
  }, [userIdForOAuth, clearError, sessionStatus]);

  useEffect(() => {
    if (sessionStatus === "authenticated" && userIdForOAuth) {
      fetchFeeds();
    } else if (sessionStatus === "unauthenticated") {
      setFeeds([]);
      setIsLoading(false);
    }
  }, [fetchFeeds, sessionStatus, userIdForOAuth]);

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userIdForOAuth) {
      setError("You must be signed in to create a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const payload = {
        name: feedData.name,
        craigslistUrl: feedData.craigslistUrl,
        sourceType: feedData.sourceType,
      }; // userId (email) is no longer sent; backend uses CUID from token

      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        userIdForOAuth
      );

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: `HTTP error ${response.status}` }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to create feed: ${response.statusText}`
        );
      }
      const newFeedFromApi: any = await response.json();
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
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error creating feed.";
      if (!errorMessage.includes("Authentication process initiated")) {
        console.error("useFeeds - createFeed error:", errorMessage);
        setError(errorMessage);
      }
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const updateFeed = async (
    feedActualId: string,
    feedData: FeedUpdateData
  ): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userIdForOAuth) {
      setError("You must be signed in to update a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds/${feedActualId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(feedData), // No userId in payload
        },
        userIdForOAuth
      );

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
      const updatedFeedFromApi: any = await response.json();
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
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error updating feed.";
      if (!errorMessage.includes("Authentication process initiated")) {
        console.error("useFeeds - updateFeed error:", errorMessage);
        setError(errorMessage);
      }
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const deleteFeed = async (feedActualId: string): Promise<boolean> => {
    if (sessionStatus !== "authenticated" || !userIdForOAuth) {
      setError("You must be signed in to delete a feed.");
      return false;
    }
    setIsMutating(true);
    clearError();
    try {
      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds/${feedActualId}`,
        { method: "DELETE" },
        userIdForOAuth
      );

      if (!response.ok && response.status !== 204) {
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
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error deleting feed.";
      if (!errorMessage.includes("Authentication process initiated")) {
        console.error("useFeeds - deleteFeed error:", errorMessage);
        setError(errorMessage);
      }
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
