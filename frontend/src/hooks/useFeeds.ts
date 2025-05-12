"use client";

import { useState, useCallback, useEffect } from "react";
import { Feed, FeedSource } from "@/types/feed";
import { useSession } from "next-auth/react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";

export interface FeedCreateData {
  name: string;
  craigslistUrl: string;
  // userId is handled by the hook using the session
  sourceType?: string;
}

export interface FeedUpdateData {
  name?: string;
  craigslistUrl?: string;
  sourceType?: string;
}

interface UseFeedsReturn {
  feeds: Feed[];
  isLoading: boolean; // For fetching the list of feeds
  isMutating: boolean; // For CUD operations (Create, Update, Delete)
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
  const { data: session } = useSession();

  const userId = session?.user?.email;
  // Change later maybe to usd CUID

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const fetchFeeds = useCallback(async () => {
    if (!userId) {
      setFeeds([]); // Clear feeds if no user
      setIsLoading(false);
      // setError("Please sign in to view your feeds.");
      return;
    }

    setIsLoading(true);
    clearError();
    try {
      const response = await fetch(
        `${API_BASE_URL}/feeds?userId=${encodeURIComponent(userId)}`
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Failed to fetch feeds: ${response.statusText}`
        );
      }
      const data: any[] = await response.json(); // Backend returns RssFeed model directly
      setFeeds(
        data.map((feedFromApi) => ({
          id: feedFromApi.id,
          name: feedFromApi.name,
          craigslistUrl: feedFromApi.craigslistUrl,
          source: (feedFromApi.sourceType as FeedSource) || "Craigslist", // Map sourceType
          updatedAt: feedFromApi.updatedAt,
          createdAt: feedFromApi.createdAt,
          feedId: feedFromApi.feedId,
          userId: feedFromApi.userId,
        }))
      );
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
  }, [userId, clearError]);

  useEffect(() => {
    // Fetch feeds when the hook is first used or when userId changes (e.g., on login/logout)
    fetchFeeds();
  }, [fetchFeeds]); // userId is a dependency of fetchFeeds

  const createFeed = async (feedData: FeedCreateData): Promise<Feed | null> => {
    if (!userId) {
      setError("You must be signed in to create a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const payload = {
        ...feedData,
        userId,
        sourceType: feedData.sourceType || "craigslist",
      };
      const response = await fetch(`${API_BASE_URL}/feeds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Failed to create feed: ${response.statusText}`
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
    if (!userId) {
      setError("You must be signed in to update a feed.");
      return null;
    }
    setIsMutating(true);
    clearError();
    try {
      const payload = { ...feedData, userId }; // Include userId for backend authorization check
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Failed to update feed: ${response.statusText}`
        );
      }
      const updatedFeedFromApi: any = await response.json();
      const updatedFeed: Feed = {
        id: updatedFeedFromApi.id,
        name: updatedFeedFromApi.name,
        craigslistUrl: updatedFeedFromApi.craigslistUrl,
        source: (updatedFeedFromApi.sourceType as FeedSource) || "Craigslist",
        updatedAt: updatedFeedFromApi.updatedAt,
        createdAt: updatedFeedFromApi.createdAt, // createdAt doesn't change on update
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
    if (!userId) {
      setError("You must be signed in to delete a feed.");
      return false;
    }
    setIsMutating(true);
    clearError();
    try {
      const response = await fetch(`${API_BASE_URL}/feeds/${feedId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }), // Include userId for backend authorization check
      });
      if (!response.ok) {
        // For DELETE, 204 No Content is success, but here we expect a body on error
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Failed to delete feed: ${response.statusText}`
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
