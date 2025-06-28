// frontend/src/app/feeds/page.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  PlusIcon,
  MapPinIcon,
  RssIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline"; // Added ArrowPathIcon
import { FeedList } from "@/components/feeds/FeedList";
import { FeedForm } from "@/components/feeds/FeedForm";
import { Feed } from "@/types/feed";
import { Button } from "@/components/ui/button";
import useFeeds, { FeedCreateData, FeedUpdateData } from "@/hooks/useFeeds";
import { useSession } from "next-auth/react";
import logger from "@/utils/logger";
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { toast } from "sonner";

export default function FeedsPage() {
  const {
    feeds,
    isLoading: isLoadingFeedsHook,
    isMutating: isMutatingFeedHook,
    error: feedHookError,
    createFeed,
    updateFeed,
    deleteFeed,
    clearError: clearFeedHookError,
  } = useFeeds();

  const [showFeedForm, setShowFeedForm] = useState(false);
  const [editingFeed, setEditingFeed] = useState<Feed | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [isApiCallLoading, setIsApiCallLoading] = useState(false);

  const { data: session, status: sessionStatus } = useSession();

  useEffect(() => {
    clearFeedHookError();
    setOperationError(null);
  }, [sessionStatus, clearFeedHookError]);

  const handleFormSubmit = async (
    feedData: FeedCreateData | FeedUpdateData
  ) => {
    setOperationError(null);
    setIsApiCallLoading(true);
    let success = false;

    if (editingFeed) {
      const result = await updateFeed(
        editingFeed.id,
        feedData as FeedUpdateData
      );
      if (result) success = true;
    } else {
      logger.info("[FeedsPage] Initiating createFeed operation via form.");
      const result = await createFeed(feedData as FeedCreateData);
      if (result) {
        success = true;
        logger.info(
          `[FeedsPage] Feed creation API call for ${result.name} (ID: ${result.id}) successful. Initial status: ${result.initialScrapeStatus}`
        );
      } else {
        logger.error("[FeedsPage] Feed creation API call failed.");
      }
    }
    setIsApiCallLoading(false);

    if (success) {
      setShowFeedForm(false);
      setEditingFeed(null);
    } else {
      setOperationError(feedHookError || "Operation failed. Please try again.");
    }
  };

  const handleEditFeed = (feed: Feed) => {
    if (
      feed.initialScrapeStatus &&
      !["COMPLETED", "FAILED", "NONE"].includes(feed.initialScrapeStatus)
    ) {
      toast.error(
        "This feed is still processing its initial listings. Please wait until it's complete to edit."
      );
      return;
    }
    setEditingFeed(feed);
    setShowFeedForm(true);
    setOperationError(null);
    clearFeedHookError();
  };

  const handleDeleteFeed = async (feedId: string) => {
    const feedToDelete = feeds.find((f) => f.id === feedId);
    if (
      feedToDelete?.initialScrapeStatus &&
      !["COMPLETED", "FAILED", "NONE"].includes(
        feedToDelete.initialScrapeStatus
      )
    ) {
      toast.error(
        "This feed is still processing. Please wait until it's complete to delete."
      );
      return;
    }

    setOperationError(null);
    if (
      !confirm(
        "Are you sure you want to delete this feed? This action cannot be undone."
      )
    ) {
      return;
    }
    setIsApiCallLoading(true);
    const success = await deleteFeed(feedId);
    setIsApiCallLoading(false);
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
      toast.error("Please sign in to create a new feed.");
      return;
    }
    if (sessionStatus === "loading") return;

    setEditingFeed(null);
    setShowFeedForm(true);
    setOperationError(null);
    clearFeedHookError();
  };

  const displayError = feedHookError || operationError;

  // isLoadingPageData represents the state where we are waiting for the initial list of feeds or session
  const isLoadingPageData =
    sessionStatus === "loading" ||
    (isLoadingFeedsHook && feeds.length === 0 && !feedHookError);

  // Find any feeds that are currently processing
  const processingFeeds = useMemo(
    () =>
      feeds.filter(
        (feed) =>
          feed.initialScrapeStatus &&
          !["COMPLETED", "FAILED", "NONE"].includes(feed.initialScrapeStatus)
      ),
    [feeds]
  );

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
              <ArrowLeftIcon className="h-4 w-4 mr-1" />
              Back to Explore
            </Link>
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

          {processingFeeds.length > 0 && (
            <div className="mb-6">
              <LoadingTips />
            </div>
          )}

          {showFeedForm ? (
            <FeedForm
              onSubmit={handleFormSubmit}
              onCancel={handleCancelForm}
              initialData={editingFeed}
              isLoading={isMutatingFeedHook || isApiCallLoading}
            />
          ) : (
            <>
              <div className="bg-white p-6 rounded-lg border border-gray-200 mb-6">
                <div className="flex items-center">
                  <div className="bg-orange-500 p-2 rounded-lg mr-3">
                    <MapPinIcon className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-gray-800">
                      Your Locations
                    </h1>
                    <p className="text-sm text-gray-500">
                      Manage your locations here. New listings are fetched when
                      you add a location.
                    </p>
                  </div>
                </div>
                {sessionStatus === "unauthenticated" && !isLoadingPageData && (
                  <div className="text-center py-6 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-yellow-700">
                      Please{" "}
                      <Link
                        href="/signin?callbackUrl=/feeds"
                        className="font-bold underline hover:text-yellow-800"
                      >
                        sign in
                      </Link>{" "}
                      to view and manage your locations.
                    </p>
                  </div>
                )}
                {sessionStatus === "authenticated" && !isLoadingPageData && (
                  <div className="text-center py-6 bg-blue-50 border border-blue-200 rounded-md mt-4">
                    <p className="text-blue-700">
                      We currently only support one location. Please delete your
                      existing location to start a new search.
                    </p>
                  </div>
                )}
              </div>

              {/* Centralized Loading Spinner for initial feed list load */}
              {isLoadingPageData &&
                sessionStatus === "authenticated" &&
                !displayError && (
                  <div className="flex justify-center items-center py-10">
                    <ArrowPathIcon className="h-10 w-10 text-orange-500 animate-spin" />
                  </div>
                )}

              {/* Display FeedList only when not in initial loading and authenticated */}
              {!isLoadingPageData &&
                sessionStatus === "authenticated" &&
                !displayError && (
                  <FeedList
                    feeds={feeds}
                    onEdit={handleEditFeed}
                    onDelete={handleDeleteFeed}
                    isLoading={isMutatingFeedHook || isApiCallLoading}
                  />
                )}
            </>
          )}
        </div>
      </main>
      <LoadingStatusModal
        isOpen={isApiCallLoading}
        onOpenChange={setIsApiCallLoading}
        statusMessage={
          editingFeed ? "Saving Changes..." : "Adding New Location..."
        }
        subMessage="Please wait while we process your request."
      />
    </div>
  );
}
