"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import useListings from "@/hooks/useListings";
import useFeeds from "@/hooks/useFeeds";
import { useSearchAndFilter } from "@/hooks/useSearchAndFilter";
import { Feed } from "@/types/feed";
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";
import { FeedFilter } from "@/components/filters/FeedFilter";
import { ListingsGrid } from "@/components/explore/listings/ListingGrid";
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { Button } from "@/components/ui/button";
import logger from "@/utils/logger";
import Link from "next/link";

export default function ExplorePage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentBackendUserId = session?.user?.backendUserId;

  const [selectedFeedObject, setSelectedFeedObject] = useState<Feed | null>(
    null
  );

  const {
    filterValues,
    handleFilterChange,
    handleFilterReset,
    getActiveFilterCount,
  } = useSearchAndFilter();

  const {
    feeds: availableFeeds,
    isLoading: isLoadingFeeds,
    error: feedsError,
    fetchFeeds,
  } = useFeeds();

  const {
    listings,
    isLoading: isLoadingListingsHook, // Renamed to avoid conflict
    error: listingsError,
    mutate: refreshListings, // This is SWR's mutate
  } = useListings();

  // State to track the previously active backendUserId to detect changes
  const [prevBackendUserId, setPrevBackendUserId] = useState<
    string | undefined | null
  >(currentBackendUserId);

  // Effect to re-fetch listings when the backendUserId changes
  useEffect(() => {
    if (currentBackendUserId && currentBackendUserId !== prevBackendUserId) {
      logger.info(
        `[ExplorePage] backendUserId changed from ${prevBackendUserId} to ${currentBackendUserId}. Triggering listings refresh.`
      );
      refreshListings(); // Re-fetch listings for the new user
      // Also refetch feeds if the user context has changed significantly
      fetchFeeds();
      // Reset local feed selection if user changes, as feeds belong to a user
      setSelectedFeedObject(null);
      handleFilterChange({ feedId: "" }); // Clear feedId from main filters
    }
    setPrevBackendUserId(currentBackendUserId);
  }, [
    currentBackendUserId,
    prevBackendUserId,
    refreshListings,
    fetchFeeds,
    handleFilterChange,
  ]);

  const handleFeedSelectInFilter = useCallback(
    (feed: Feed | null) => {
      setSelectedFeedObject(feed);
      handleFilterChange({ feedId: feed?.id || "" });
      logger.info(
        `[ExplorePage] Feed selected: ${
          feed ? feed.name : "All Feeds"
        }. Filter updated. Listings will re-fetch due to SWR key change (if useListings depends on feedId in key) or manual mutate.`
      );
      // If useListings SWR key doesn't directly include feedId, you might need to call refreshListings() here too.
      // However, with backendUserId in SWR key, changing user will already trigger a fresh fetch.
      // Filtering by feed within the *same user's session* might require a manual mutate if not part of SWR key.
      // For now, assuming the backend filters by feedId if provided in the query, or the frontend filters the results.
      // The provided useListings doesn't show feedId in its SWR key, so a manual mutate after feed selection is good.
      refreshListings();
    },
    [handleFilterChange, refreshListings]
  );

  const handleRefreshAction = useCallback(() => {
    logger.info("[ExplorePage] Manual refresh triggered.");
    if (sessionStatus === "authenticated") {
      fetchFeeds();
    }
    refreshListings();
  }, [fetchFeeds, refreshListings, sessionStatus]);

  // isLoadingListings from the hook now correctly reflects SWR's loading state
  // based on the user-specific key and whether the session is ready.
  const effectiveIsLoading =
    sessionStatus === "loading" || isLoadingFeeds || isLoadingListingsHook;
  const displayError = feedsError || listingsError;

  if (sessionStatus === "loading" && !currentBackendUserId) {
    // Show a generic loading if NextAuth is loading and we don't have backendUserId yet
    return (
      <LoadingStatusModal
        isOpen={true}
        onOpenChange={() => {}}
        statusMessage="Loading Session..."
        subMessage="Please wait while we prepare your experience."
      />
    );
  }

  if (sessionStatus === "unauthenticated") {
    return (
      <div className="min-h-screen bg-gray-50">
        <main className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto text-center bg-white p-8 rounded-lg shadow-md">
            <h1 className="text-2xl font-bold text-primary mb-4">
              Access Denied
            </h1>
            <p className="text-gray-600 mb-6">
              Please sign in to explore listings and manage your feeds.
            </p>
            <Button asChild>
              <Link href="/signin?callbackUrl=/explore">Sign In</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // If authenticated but backendUserId is somehow still missing (should be rare after SessionManager runs)
  if (sessionStatus === "authenticated" && !currentBackendUserId) {
    return (
      <LoadingStatusModal
        isOpen={true}
        onOpenChange={() => {}}
        statusMessage="Finalizing Session..."
        subMessage="Almost there, just getting things ready!"
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
            <div className="md:col-span-1 space-y-6">
              <FeedFilter
                feeds={availableFeeds}
                selectedFeed={selectedFeedObject}
                onFeedSelect={handleFeedSelectInFilter}
                isLoading={isLoadingFeeds}
              />
              <FilterBar
                filterValues={filterValues}
                onFilterChange={handleFilterChange}
                onFilterReset={() => {
                  handleFilterReset();
                  setSelectedFeedObject(null);
                  refreshListings(); // Refresh after resetting filters
                }}
                activeFilterCount={getActiveFilterCount()}
              />
            </div>

            <div className="md:col-span-3">
              {displayError && (
                <div className="text-center py-8 bg-red-50 p-4 rounded-md border border-red-200">
                  <p className="text-red-700 font-semibold">
                    Error loading data:{" "}
                    {typeof displayError === "string"
                      ? displayError
                      : (displayError as Error).message}
                  </p>
                  <Button
                    onClick={handleRefreshAction}
                    variant="outline"
                    className="mt-4"
                  >
                    Try Again
                  </Button>
                </div>
              )}
              {effectiveIsLoading && !displayError && (
                <LoadingStatusModal
                  isOpen={true}
                  onOpenChange={() => {}} // Should be controlled by isLoading state
                  statusMessage="Fetching Listings..."
                  subMessage="Hang tight, we're finding the best spots for you!"
                />
              )}
              {!effectiveIsLoading &&
                !displayError &&
                listings.length === 0 && (
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Found
                    </h3>
                    <p className="text-gray-500">
                      {selectedFeedObject
                        ? `No listings match your current filters for the feed "${selectedFeedObject.name}".`
                        : "No listings match your current filters. Try adjusting them or select a different feed."}
                    </p>
                    <Button
                      onClick={handleRefreshAction}
                      variant="default"
                      className="mt-4"
                    >
                      Refresh Listings
                    </Button>
                  </div>
                )}
              {!effectiveIsLoading && !displayError && listings.length > 0 && (
                <ListingsGrid
                  listings={listings}
                  isLoading={isLoadingListingsHook ?? false}
                  onRefresh={handleRefreshAction}
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
