"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Rss } from "lucide-react";
import { FeedList } from "@/components/feeds/FeedList";
import { FeedForm } from "@/components/feeds/FeedForm";
import { Feed } from "@/types/feed";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import useFeeds, { FeedCreateData, FeedUpdateData } from "@/hooks/useFeeds"; // Import the hook
import { useSession } from "next-auth/react"; // For checking session status
import { LoadingScreen } from "@/components/ui/loading-screen";

export default function FeedsPage() {
  const {
    feeds,
    isLoading: isLoadingFeeds,
    isMutating,
    error: fetchError,
    createFeed,
    updateFeed,
    deleteFeed,
    clearError,
  } = useFeeds();

  const [showFeedForm, setShowFeedForm] = useState(false);
  const [editingFeed, setEditingFeed] = useState<Feed | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);

  const { data: session, status: sessionStatus } = useSession();
  const userId = session?.user?.email; // Or your preferred user identifier

  // Clear errors when component mounts or userId changes
  useEffect(() => {
    clearError();
    setOperationError(null);
  }, [userId, clearError]);

  const handleFormSubmit = async (
    feedData: FeedCreateData | FeedUpdateData
  ) => {
    setOperationError(null); // Clear previous operation errors
    let success = false;
    if (editingFeed) {
      const result = await updateFeed(
        editingFeed.id,
        feedData as FeedUpdateData
      );
      if (result) success = true;
    } else {
      const result = await createFeed(feedData as FeedCreateData);
      if (result) success = true;
    }

    if (success) {
      setShowFeedForm(false);
      setEditingFeed(null);
    } else {
      // Error is handled by the hook and set in 'fetchError' if it's a general fetch issue,
      // or you might want to set a specific 'operationError' here based on hook's return.
      // For simplicity, we assume the hook's 'error' state covers this.
      setOperationError(
        "Operation failed. Please check the error message below or try again."
      );
    }
  };

  const handleEditFeed = (feed: Feed) => {
    setEditingFeed(feed);
    setShowFeedForm(true);
    setOperationError(null); // Clear error when opening form
    clearError(); // Clear fetch error from hook
  };

  const handleDeleteFeed = async (feedId: string) => {
    setOperationError(null);
    if (
      !confirm(
        "Are you sure you want to delete this feed? This action cannot be undone."
      )
    ) {
      return;
    }
    const success = await deleteFeed(feedId);
    if (!success) {
      setOperationError("Failed to delete feed. Please try again.");
    }
  };

  const handleCancelForm = () => {
    setShowFeedForm(false);
    setEditingFeed(null);
    setOperationError(null);
    clearError();
  };

  const handleAddNewFeed = () => {
    if (sessionStatus === "unauthenticated") {
      alert("Please sign in to create a new feed.");
      // Consider redirecting: router.push('/signin');
      return;
    }
    if (sessionStatus === "loading") return; // Wait for session to load

    setEditingFeed(null);
    setShowFeedForm(true);
    setOperationError(null);
    clearError();
  };

  const displayError = fetchError || operationError;

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6 flex justify-between items-center">
            <Link
              href="/explore"
              className="inline-flex items-center text-gray-600 hover:text-orange-600 transition-colors"
              aria-label="Back to Explore"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Explore
            </Link>
            {sessionStatus === "authenticated" && (
              <Button
                onClick={handleAddNewFeed}
                className="bg-orange-500 hover:bg-orange-600"
                disabled={isMutating}
              >
                <Plus className="h-4 w-4 mr-2" />
                {isMutating && editingFeed === null
                  ? "Creating..."
                  : "Create New Feed"}
              </Button>
            )}
          </div>

          {displayError && (
            <div
              className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4"
              role="alert"
            >
              <strong className="font-bold">Error: </strong>
              <span className="block sm:inline">{displayError}</span>
              <button
                onClick={() => {
                  setOperationError(null);
                  clearError();
                }}
                className="absolute top-0 bottom-0 right-0 px-4 py-3"
              >
                <span className="text-2xl">×</span>
              </button>
            </div>
          )}

          {showFeedForm ? (
            <FeedForm
              onSubmit={handleFormSubmit}
              onCancel={handleCancelForm}
              initialData={editingFeed}
              isLoading={isMutating}
            />
          ) : (
            <>
              <div className="bg-white p-6 rounded-lg shadow border border-gray-200 mb-6">
                <div className="flex items-center mb-4">
                  <Rss className="h-8 w-8 text-orange-500 mr-3" />
                  <div>
                    <h1 className="text-2xl font-bold text-gray-800">
                      Your Monitored Feeds
                    </h1>
                    <p className="text-sm text-gray-500">
                      Manage your Craigslist search feeds here.
                    </p>
                  </div>
                </div>
                {sessionStatus === "loading" && <LoadingScreen />}
                {sessionStatus === "unauthenticated" && !isLoadingFeeds && (
                  <div className="text-center py-6 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-yellow-700">
                      Please{" "}
                      <Link
                        href="/signin"
                        className="font-bold underline hover:text-yellow-800"
                      >
                        sign in
                      </Link>{" "}
                      to view and manage your feeds.
                    </p>
                  </div>
                )}
              </div>
              {sessionStatus === "authenticated" && (
                <>
                  {isLoadingFeeds ? (
                    <LoadingScreen />
                  ) : (
                    <FeedList
                      feeds={feeds}
                      onEdit={handleEditFeed}
                      onDelete={handleDeleteFeed}
                      isLoading={isMutating}
                    />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
