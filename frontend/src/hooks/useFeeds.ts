"use client";

import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession } from "next-auth/react";
import {
  getAccessToken,
  refreshToken,
  clearTokens,
  redirectToAuthorize,
} from "@/lib/oauthClient";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";

// FeedCreateData for the hook, to be passed to the service/controller.
// The backend controller has been updated to not require userId in body if using token CUID.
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

// Helper function to handle API requests with OAuth token
const makeAuthenticatedRequest = async (
  url: string,
  options: RequestInit,
  userIdForOAuth: string // This is the CUID for getAccessToken/refreshToken calls
): Promise<Response> => {
  let accessToken = await getAccessToken(userIdForOAuth);

  if (!accessToken) {
    // This indicates that getAccessToken might have initiated a redirect, or failed to get a token.
    // The redirectToAuthorize within getAccessToken should handle the redirection.
    // Throwing an error here signals the calling function that auth needs to be re-established.
    console.error(
      "[useFeeds] Access token not available. Authentication flow should be in progress or has failed."
    );
    throw new Error(
      "Authentication required. Please complete the login process."
    );
  }

  const makeRequest = async (token: string) => {
    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
      credentials: "omit",
    });
  };

  let response = await makeRequest(accessToken);

  if (response.status === 401) {
    // Unauthorized, likely expired token
    console.log(
      "[useFeeds] Access token might be expired. Attempting refresh..."
    );
    try {
      await refreshToken(); // Attempt to refresh tokens (updates stored tokens)
      accessToken = await getAccessToken(userIdForOAuth); // Get the new token
      if (!accessToken) {
        // If still no token after refresh, re-initiate full auth
        console.error(
          "[useFeeds] Failed to get access token after refresh. Redirecting to authorize."
        );
        clearTokens(); // Clear old/invalid tokens
        redirectToAuthorize(userIdForOAuth); // This will redirect the user
        throw new Error("Session refresh failed. Please log in again."); // This error signals the UI
      }
      console.log("[useFeeds] Token refreshed. Retrying request...");
      response = await makeRequest(accessToken); // Retry with new token
    } catch (refreshError) {
      console.error("[useFeeds] Token refresh process failed:", refreshError);
      clearTokens();
      redirectToAuthorize(userIdForOAuth);
      throw new Error("Your session has expired. Please log in again.");
    }
  }
  return response;
};

export default function useFeeds(): UseFeedsReturn {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();

  // Use the CUID from the NextAuth session for OAuth token management
  const userIdForOAuth = (session?.user as any)?.id;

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
        "[useFeeds] Not authenticated or CUID (userIdForOAuth) missing, cannot fetch feeds."
      );
      setFeeds([]);
      setIsLoading(false);
      // setError("User not authenticated."); // Optionally set an error if you want to display it
      return;
    }

    setIsLoading(true);
    clearError();
    try {
      // The URL for fetching feeds should NOT include the userId query parameter.
      // The backend will identify the user from the Bearer token.
      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds`, // URL does not need userId query param
        { method: "GET" },
        userIdForOAuth // CUID is passed for token management within makeAuthenticatedRequest
      );

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: "Failed to parse error response" }));
        throw new Error(
          errorData.message ||
            errorData.error || // Prefer 'message' if available from backend error structure
            `Failed to fetch feeds: ${response.statusText} (${response.status})`
        );
      }

      const data: any[] = await response.json();
      setFeeds(
        data.map((feedFromApi) => ({
          id: feedFromApi.id, // This is the RssFeed model's CUID
          name: feedFromApi.name,
          craigslistUrl: feedFromApi.craigslistUrl,
          source: (feedFromApi.sourceType as FeedSource) || "Craigslist", // Default if sourceType is missing
          updatedAt: feedFromApi.updatedAt,
          createdAt: feedFromApi.createdAt,
          feedId: feedFromApi.feedId, // The short random hex ID
          userId: feedFromApi.userId, // The User CUID this feed belongs to
        }))
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unknown error occurred while fetching feeds.";
      console.error("useFeeds - fetchFeeds error:", errorMessage);
      setError(errorMessage);
      setFeeds([]); // Clear feeds on error
    } finally {
      setIsLoading(false);
    }
  }, [userIdForOAuth, clearError, sessionStatus]);

  useEffect(() => {
    if (sessionStatus !== "loading" && userIdForOAuth) {
      // Fetch only if session is loaded and we have the CUID
      fetchFeeds();
    } else if (sessionStatus === "unauthenticated") {
      setFeeds([]); // Clear feeds if user is unauthenticated
      setIsLoading(false);
    }
  }, [fetchFeeds, sessionStatus, userIdForOAuth]);

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userIdForOAuth) {
      // userIdForOAuth is CUID
      setError("You must be signed in to create a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      // Backend now uses token for userId, so payload should only contain feed-specific data
      const payload = {
        name: feedData.name,
        craigslistUrl: feedData.craigslistUrl,
        sourceType: feedData.sourceType,
      };

      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        userIdForOAuth // CUID for token logic
      );

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: "Failed to parse error response" }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to create feed: ${response.statusText} (${response.status})`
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
        err instanceof Error
          ? err.message
          : "An unknown error occurred while creating the feed.";
      console.error("useFeeds - createFeed error:", errorMessage);
      setError(errorMessage);
      return null;
    } finally {
      setIsMutating(false);
    }
  };

  const updateFeed = async (
    feedActualId: string, // This is the RssFeed CUID
    feedData: FeedUpdateData
  ): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userIdForOAuth) {
      setError("You must be signed in to update a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      // The payload for update should not contain any user identifier,
      // as authorization is done via token and route param (feedId).
      const response = await makeAuthenticatedRequest(
        `${API_BASE_URL}/feeds/${feedActualId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(feedData),
        },
        userIdForOAuth // CUID for token logic
      );

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: "Failed to parse error response" }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to update feed: ${response.statusText} (${response.status})`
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
        err instanceof Error
          ? err.message
          : "An unknown error occurred while updating the feed.";
      console.error("useFeeds - updateFeed error:", errorMessage);
      setError(errorMessage);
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
        userIdForOAuth // CUID for token logic
      );

      if (!response.ok && response.status !== 204 /* No Content */) {
        const errorData = await response
          .json()
          .catch(() => ({ error: "Failed to parse error response" }));
        throw new Error(
          errorData.message ||
            errorData.error ||
            `Failed to delete feed: ${response.statusText} (${response.status})`
        );
      }
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedActualId));
      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unknown error occurred while deleting the feed.";
      console.error("useFeeds - deleteFeed error:", errorMessage);
      setError(errorMessage);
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
