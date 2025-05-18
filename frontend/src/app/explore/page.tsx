"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import useListings from "@/hooks/useListings";
import useFeeds from "@/hooks/useFeeds"; // Hook to get user's feeds
import { useSearchAndFilter } from "@/hooks/useSearchAndFilter";
import { Feed } from "@/types/feed";
import { Listing } from "@/types/listing";
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";
import { FeedFilter } from "@/components/filters/FeedFilter";
import { ListingsGrid } from "@/components/explore/listings/ListingGrid"; // Ensure path is correct
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { Button } from "@/components/ui/button";
// Header and Footer are typically in layout
// import { Header } from "@/components/layout/Header";
// import { Footer } from "@/components/layout/Footer";
import logger from "@/utils/logger";

export default function ExplorePage() {
  const { data: session, status: sessionStatus } = useSession();

  // State for selected feed from the filter
  const [selectedFeedObject, setSelectedFeedObject] = useState<Feed | null>(
    null
  );

  // Hook for managing search and general filter values
  const {
    filterValues, // This object holds all filters, including feedId
    handleFilterChange,
    handleFilterReset,
    getActiveFilterCount,
  } = useSearchAndFilter();

  // Hook to fetch the user's available feeds for the filter
  const {
    feeds: availableFeeds,
    isLoading: isLoadingFeeds,
    error: feedsError,
    fetchFeeds,
  } = useFeeds();

  // Hook to fetch listings based on current filterValues (which includes feedId)
  const {
    listings,
    isLoading: isLoadingListings,
    error: listingsError,
    mutate: refreshListings,
  } = useListings();

  // Callback for when a feed is selected in the FeedFilter
  const handleFeedSelectInFilter = useCallback(
    (feed: Feed | null) => {
      setSelectedFeedObject(feed);
      // Update the feedId in the main filterValues object
      // This will trigger useListings to re-fetch with the new feedId
      handleFilterChange({ feedId: feed?.id || "" });
      logger.info(
        `[ExplorePage] Feed selected: ${
          feed ? feed.name : "All Feeds"
        }. Filter updated.`
      );
    },
    [handleFilterChange]
  );

  // Handle manual refresh action (e.g., from a button)
  const handleRefreshAction = useCallback(() => {
    logger.info("[ExplorePage] Manual refresh triggered.");
    if (sessionStatus === "authenticated") {
      fetchFeeds(); // Re-fetch feed list in case new ones were added elsewhere
    }
    refreshListings(); // Re-fetch listings based on current filters
  }, [fetchFeeds, refreshListings, sessionStatus]);

  const effectiveIsLoading =
    sessionStatus === "loading" || isLoadingFeeds || isLoadingListings;
  const displayError = feedsError || listingsError;

  if (sessionStatus === "loading") {
    return (
      <LoadingStatusModal
        isOpen={true}
        onOpenChange={() => {}}
        statusMessage="Authenticating..."
        subMessage="Please wait while we check your session."
      />
    );
  }

  if (sessionStatus === "unauthenticated") {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* <Header /> */}
        <main className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Access Denied
            </h1>
            <p className="text-gray-600">
              Please sign in to explore listings and manage your feeds.
            </p>
            {/* Link to sign-in page */}
          </div>
        </main>
        {/* <Footer /> */}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* <Header /> */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
            {/* Filters Sidebar (Left Column) */}
            <div className="md:col-span-1 space-y-6">
              <FeedFilter
                feeds={availableFeeds}
                selectedFeed={selectedFeedObject}
                onFeedSelect={handleFeedSelectInFilter}
                isLoading={isLoadingFeeds}
              />
              <FilterBar
                filterValues={filterValues}
                onFilterChange={handleFilterChange} // General filter changes
                onFilterReset={() => {
                  handleFilterReset(); // Resets all filters including search terms
                  setSelectedFeedObject(null); // Also reset selected feed in UI
                }}
                activeFilterCount={getActiveFilterCount()}
              />
            </div>

            {/* Listings Display (Right Column) */}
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
                  isLoading={isLoadingListings}
                  onRefresh={handleRefreshAction}
                />
              )}
            </div>
          </div>
        </div>
      </main>
      {/* <Footer /> */}
    </div>
  );
}
