"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Rss as RssIcon } from "lucide-react"; // Renamed Rss to RssIcon to avoid conflict
import { FeedList } from "@/components/feeds/FeedList";
import { FeedForm } from "@/components/feeds/FeedForm";
import { Feed } from "@/types/feed";
import { Button } from "@/components/ui/button";
// Header and Footer are typically in layout, but if you need them specifically here:
// import { Header } from "@/components/layout/Header";
// import { Footer } from "@/components/layout/Footer";
import useFeeds, { FeedCreateData, FeedUpdateData } from "@/hooks/useFeeds";
import { useSession } from "next-auth/react";
import logger from "@/utils/logger";
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";

export default function FeedsPage() {
  const {
    feeds,
    isLoading: isLoadingFeedsHook, // Loading state for fetching feeds
    isMutating: isMutatingFeedHook, // Mutating state for CUD operations from the hook
    error: feedHookError,
    createFeed,
    updateFeed,
    deleteFeed,
    clearError: clearFeedHookError,
  } = useFeeds();

  const [showFeedForm, setShowFeedForm] = useState(false);
  const [editingFeed, setEditingFeed] = useState<Feed | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null); // For specific form operation errors

  // State for the loading modal during feed creation
  const [isCreatingFeedViaModal, setIsCreatingFeedViaModal] = useState(false);

  const { data: session, status: sessionStatus } = useSession();

  // Clear errors when component mounts or session status changes
  useEffect(() => {
    clearFeedHookError();
    setOperationError(null);
  }, [sessionStatus, clearFeedHookError]);

  const handleFormSubmit = async (
    feedData: FeedCreateData | FeedUpdateData
  ) => {
    setOperationError(null);
    let success = false;

    if (editingFeed) {
      // This is an update operation
      const result = await updateFeed(
        editingFeed.id,
        feedData as FeedUpdateData
      );
      if (result) success = true;
    } else {
      // This is a create operation
      setIsCreatingFeedViaModal(true); // Show loading modal
      logger.info("[FeedsPage] Initiating createFeed operation.");
      const result = await createFeed(feedData as FeedCreateData);
      // The modal will be hidden based on the result or if an error occurs by the finally block or error handling
      // However, it's good practice to ensure it's hidden if the operation completes, regardless of specific success metric from createFeed here
      // if createFeed itself handles errors and might not throw, ensure setIsCreatingFeedViaModal(false) is robustly called.
      // For now, assuming createFeed either returns a result or throws/sets an error caught by useFeeds.
      // The modal is primarily for the duration of the async call.
      setIsCreatingFeedViaModal(false); // Hide loading modal after the operation
      if (result) {
        success = true;
        logger.info(`[FeedsPage] Feed created successfully: ${result.id}`);
      } else {
        logger.error("[FeedsPage] Feed creation failed.");
        // The error should be set by the useFeeds hook (feedHookError)
      }
    }

    if (success) {
      setShowFeedForm(false);
      setEditingFeed(null);
    } else {
      // Error is primarily handled by feedHookError.
      // We can set operationError if there's a specific UI message needed.
      setOperationError(feedHookError || "Operation failed. Please try again.");
    }
  };

  const handleEditFeed = (feed: Feed) => {
    setEditingFeed(feed);
    setShowFeedForm(true);
    setOperationError(null);
    clearFeedHookError();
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
      setOperationError(
        feedHookError || "Failed to delete feed. Please try again."
      );
    }
  };

  const handleCancelForm = () => {
    setShowFeedForm(false);
    setEditingFeed(null);
    setOperationError(null);
    clearFeedHookError();
  };

  const handleAddNewFeed = () => {
    if (sessionStatus === "unauthenticated") {
      alert("Please sign in to create a new feed."); // Or use a toast/modal
      return;
    }
    if (sessionStatus === "loading") return;

    setEditingFeed(null);
    setShowFeedForm(true);
    setOperationError(null);
    clearFeedHookError();
  };

  const displayError = feedHookError || operationError;
  const isLoadingOverall = sessionStatus === "loading" || isLoadingFeedsHook;

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* <Header /> */} {/* Usually in RootLayoutContent */}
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
                disabled={isMutatingFeedHook || isCreatingFeedViaModal}
              >
                <Plus className="h-4 w-4 mr-2" />
                {(isMutatingFeedHook && editingFeed === null) ||
                isCreatingFeedViaModal
                  ? "Processing..."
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
                  clearFeedHookError();
                }}
                className="absolute top-0 bottom-0 right-0 px-4 py-3"
                aria-label="Close error message"
              >
                <span className="text-2xl leading-none">&times;</span>
              </button>
            </div>
          )}

          {showFeedForm ? (
            <FeedForm
              onSubmit={handleFormSubmit}
              onCancel={handleCancelForm}
              initialData={editingFeed}
              isLoading={isMutatingFeedHook || isCreatingFeedViaModal}
            />
          ) : (
            <>
              <div className="bg-white p-6 rounded-lg shadow border border-gray-200 mb-6">
                <div className="flex items-center mb-4">
                  <RssIcon className="h-8 w-8 text-orange-500 mr-3" />
                  <div>
                    <h1 className="text-2xl font-bold text-gray-800">
                      Your Monitored Feeds
                    </h1>
                    <p className="text-sm text-gray-500">
                      Manage your Craigslist search feeds here. New listings are
                      fetched when you create a feed.
                    </p>
                  </div>
                </div>
                {sessionStatus === "unauthenticated" && !isLoadingOverall && (
                  <div className="text-center py-6 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-yellow-700">
                      Please{" "}
                      <Link
                        href="/signin?callbackUrl=/feeds"
                        className="font-bold underline hover:text-yellow-800"
                      >
                        sign in
                      </Link>{" "}
                      to view and manage your feeds.
                    </p>
                  </div>
                )}
              </div>
              {sessionStatus === "authenticated" && !isLoadingOverall && (
                <FeedList
                  feeds={feeds}
                  onEdit={handleEditFeed}
                  onDelete={handleDeleteFeed}
                  isLoading={isMutatingFeedHook} // Pass general mutating state for delete/edit indication
                />
              )}
            </>
          )}
        </div>
      </main>
      {/* <Footer /> */} {/* Usually in RootLayoutContent */}
      {/* Loading Modal for Creating Feed */}
      <LoadingStatusModal
        isOpen={isCreatingFeedViaModal}
        onOpenChange={setIsCreatingFeedViaModal}
        statusMessage="Creating Your Feed"
        subMessage="We're fetching initial listings from Craigslist and saving them. This might take a moment..."
      />
    </div>
  );
}
