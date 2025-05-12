"use client";

import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession } from "next-auth/react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";

export interface FeedCreateData {
  name: string;
  craigslistUrl: string;
  sourceType?: string;
  // userId (email) is sent in body for backend service, auth is via cookie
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

export default function useFeeds(): UseFeedsReturn {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: session, status: sessionStatus } = useSession();

  const userEmailForAPIQuery = session?.user?.email;

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const fetchFeeds = useCallback(async () => {
    if (sessionStatus === "loading") {
      return;
    }
    if (sessionStatus === "unauthenticated" || !userEmailForAPIQuery) {
      console.log("[useFeeds] Authentication status:", {
        status: sessionStatus,
        userEmail: userEmailForAPIQuery,
        hasSession: !!session,
      });
      setFeeds([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    clearError();
    try {
      if (!userEmailForAPIQuery) {
        throw new Error("User email is not available for API request query.");
      }

      console.log("[useFeeds] Making API request with:", {
        userEmail: userEmailForAPIQuery,
        sessionStatus,
        credentials: "include", // Confirm credentials are being sent
      });

      // Debug cookie transmission
      const testCookieEndpoint = `${API_BASE_URL}/user/test-cookies`;
      try {
        const cookieTest = await fetch(testCookieEndpoint, {
          method: "GET",
          credentials: "include",
        });
        const cookieResult = await cookieTest.json();
        console.log("[useFeeds] Cookie test result:", cookieResult);
      } catch (e) {
        console.error("[useFeeds] Cookie test failed:", e);
      }

      const response = await fetch(
        `${API_BASE_URL}/feeds?userId=${encodeURIComponent(
          userEmailForAPIQuery
        )}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 401 || response.status === 403) {
          console.error(
            "Auth error fetching feeds:",
            errorData.error || response.statusText
          );
          setError(
            errorData.error || "You are not authorized to view these feeds."
          );
        } else {
          throw new Error(
            errorData.error ||
              `Failed to fetch feeds: ${response.statusText} (${response.status})`
          );
        }
        setFeeds([]);
      } else {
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
            userId: feedFromApi.userId, // This is the CUID from backend
          }))
        );
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unknown error occurred while fetching feeds.";
      console.error("useFeeds - fetchFeeds error:", errorMessage);
      setError(errorMessage);
      setFeeds([]);
    } finally {
      setIsLoading(false);
    }
  }, [userEmailForAPIQuery, clearError, sessionStatus]);

  useEffect(() => {
    if (sessionStatus !== "loading") {
      fetchFeeds();
    }
  }, [fetchFeeds, sessionStatus]);

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userEmailForAPIQuery) {
      setError("You must be signed in to create a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const payload = {
        ...feedData,
        userId: userEmailForAPIQuery, // Backend service expects email in body for its current logic
      };
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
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
    feedId: string,
    feedData: FeedUpdateData
  ): Promise<Feed | null> => {
    if (sessionStatus !== "authenticated" || !userEmailForAPIQuery) {
      setError("You must be signed in to update a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const payload = { ...feedData, userId: userEmailForAPIQuery };
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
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
        prevFeeds.map((f) => (f.id === feedId ? updatedFeed : f))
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

  const deleteFeed = async (feedId: string): Promise<boolean> => {
    if (sessionStatus !== "authenticated" || !userEmailForAPIQuery) {
      setError("You must be signed in to delete a feed.");
      return false;
    }
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: userEmailForAPIQuery }),
        credentials: "include",
      });
      if (!response.ok && response.status !== 204) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
            `Failed to delete feed: ${response.statusText} (${response.status})`
        );
      }
      setFeeds((prevFeeds) => prevFeeds.filter((f) => f.id !== feedId));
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
