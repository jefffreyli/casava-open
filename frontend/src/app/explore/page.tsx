"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import useListings from "@/hooks/useListings";
import useFeeds from "@/hooks/useFeeds";
import { useSearchAndFilter } from "@/hooks/useSearchAndFilter";
import { Feed } from "@/types/feed";
import { Listing } from "@/types";
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";
import { FeedFilter } from "@/components/filters/FeedFilter";
import { ListingsGrid } from "@/components/explore/listings/ListingGrid";
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { Button } from "@/components/ui/button";
import logger from "@/utils/logger";
import Link from "next/link";
import { FilterValues } from "@/types/filters";

const applyClientFilters = (
  allListings: Listing[],
  filters: FilterValues
): Listing[] => {
  if (!allListings) return [];
  // logger.debug("[applyClientFilters] Applying filters: ", filters, "on", allListings.length, "listings");

  const filtered = allListings.filter((listing) => {
    if (!listing) return false;
    if (filters.feedId && listing.feedId !== filters.feedId) return false;

    const price =
      typeof listing.price === "number"
        ? listing.price
        : parseFloat(String(listing.price));
    if (
      filters.priceMin !== undefined &&
      filters.priceMin !== null &&
      (isNaN(price) || price < filters.priceMin)
    )
      return false;
    if (
      filters.priceMax !== undefined &&
      filters.priceMax !== null &&
      (isNaN(price) || price > filters.priceMax)
    )
      return false;

    // Rooms filter
    if (filters.rooms !== undefined && filters.rooms !== null) {
      const listingRooms =
        typeof listing.rooms === "number"
          ? listing.rooms
          : parseFloat(String(listing.rooms));
      if (isNaN(listingRooms) || listingRooms !== filters.rooms) return false;
    }

    // Bathrooms filter
    if (filters.bathrooms !== undefined && filters.bathrooms !== null) {
      const listingBathrooms =
        typeof listing.bathrooms === "number"
          ? listing.bathrooms
          : parseFloat(String(listing.bathrooms));
      if (isNaN(listingBathrooms) || listingBathrooms !== filters.bathrooms)
        return false;
    }

    if (
      filters.city &&
      listing.address?.city &&
      !listing.address.city.toLowerCase().includes(filters.city.toLowerCase())
    )
      return false;

    if (filters.startDate && listing.availableFrom) {
      try {
        const filterStartDate = new Date(filters.startDate);
        const listingAvailableFrom = new Date(listing.availableFrom);
        if (listingAvailableFrom < filterStartDate) return false;
      } catch (e) {
        logger.warn(
          "Invalid date for startDate comparison",
          listing.availableFrom
        );
      }
    }
    if (filters.endDate && listing.availableTo) {
      try {
        const filterEndDate = new Date(filters.endDate);
        const listingAvailableTo = new Date(listing.availableTo);
        // Corrected logic: listing should be available *before* or *on* the filterEndDate
        // And availableTo should be *after* or *on* the filterStartDate
        // The previous logic might have been too restrictive if availableTo was being compared to filterEndDate
        // For a range, a listing is valid if:
        // listing.availableFrom <= filter.endDate AND listing.availableTo >= filter.startDate
        const listingStart = new Date(listing.availableFrom);
        const listingEnd = new Date(listing.availableTo);
        const filterStart = filters.startDate
          ? new Date(filters.startDate)
          : null;
        const filterEnd = filters.endDate ? new Date(filters.endDate) : null;

        if (filterStart && listingEnd < filterStart) return false;
        if (filterEnd && listingStart > filterEnd) return false;
      } catch (e) {
        logger.warn("Invalid date for endDate comparison", listing.availableTo);
      }
    }

    if (filters.intent && listing.intent !== filters.intent) return false;
    if (filters.source && listing.source !== filters.source) return false;

    if (filters.keywords) {
      const keywordsLower = filters.keywords.toLowerCase();
      const titleMatch = listing.title?.toLowerCase().includes(keywordsLower);
      const descriptionMatch = listing.description
        ?.toLowerCase()
        .includes(keywordsLower);
      if (!titleMatch && !descriptionMatch) return false;
    }

    if (filters.amenities && filters.amenities.length > 0) {
      if (
        !listing.amenities ||
        !Array.isArray(listing.amenities) ||
        !filters.amenities.every((fav) => listing.amenities.includes(fav))
      )
        return false;
    }

    return true;
  });
  // logger.debug(`[applyClientFilters] Output listings count: ${filtered.length}`);
  return filtered;
};

export default function ExplorePage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentBackendUserId = session?.user?.backendUserId;

  const [selectedFeedObject, setSelectedFeedObject] = useState<Feed | null>(
    null
  );
  const [isFetchingAll, setIsFetchingAll] = useState(false);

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

  const serverSideFilters = useMemo(
    () => ({
      feedId: filterValues.feedId || null,
    }),
    [filterValues.feedId]
  );

  const {
    listings: allFetchedListings,
    error: listingsError,
    isLoading: isLoadingListingsOverall,
    isLoadingMore,
    hasMore,
    size,
    setSize,
    mutate: refreshAllListingsFromServer,
    isValidating: isListingsValidating,
    totalCount,
  } = useListings(serverSideFilters);

  const [prevBackendUserId, setPrevBackendUserId] = useState<
    string | undefined | null
  >(currentBackendUserId);
  const [prevServerSideFiltersFeedId, setPrevServerSideFiltersFeedId] =
    useState<string | null | undefined>(serverSideFilters.feedId);

  useEffect(() => {
    if (currentBackendUserId && currentBackendUserId !== prevBackendUserId) {
      logger.info(
        `[ExplorePage] User session changed. Old: ${prevBackendUserId}, New: ${currentBackendUserId}. Refreshing data.`
      );
      refreshAllListingsFromServer();
      fetchFeeds();
      setSelectedFeedObject(null);
      handleFilterReset();
      setIsFetchingAll(false); // Reset fetch all state
    }
    setPrevBackendUserId(currentBackendUserId);

    if (serverSideFilters.feedId !== prevServerSideFiltersFeedId) {
      logger.info(
        `[ExplorePage] serverSideFilters.feedId changed. Old: ${prevServerSideFiltersFeedId}, New: ${serverSideFilters.feedId}. Resetting allFetched and displayedListings will refetch from page 1.`
      );
      setIsFetchingAll(false); // Reset fetch all state for new feed
    }
    setPrevServerSideFiltersFeedId(serverSideFilters.feedId);
  }, [
    currentBackendUserId,
    prevBackendUserId,
    serverSideFilters.feedId,
    prevServerSideFiltersFeedId, // React to feedId change
    refreshAllListingsFromServer,
    fetchFeeds,
    handleFilterReset,
  ]);

  // Effect to automatically fetch all pages for the current serverSideFilters
  useEffect(() => {
    if (
      sessionStatus === "authenticated" &&
      currentBackendUserId &&
      !isLoadingListingsOverall &&
      serverSideFilters
    ) {
      if (
        hasMore &&
        !isLoadingMore &&
        !isListingsValidating &&
        !isFetchingAll &&
        totalCount > 0 &&
        allFetchedListings.length < totalCount
      ) {
        logger.info(
          `[ExplorePage AutoFetch] Conditions met to fetch next page. Current: ${allFetchedListings.length}/${totalCount}. SWR Size: ${size}. Will increment.`
        );
        setIsFetchingAll(true); // Indicate that auto-fetching process has started/is ongoing
        setSize(size + 1);
      } else if (allFetchedListings.length >= totalCount && totalCount > 0) {
        logger.info(
          `[ExplorePage AutoFetch] All listings fetched: ${allFetchedListings.length}/${totalCount}.`
        );
        setIsFetchingAll(false); // All fetched, stop indication
      } else if (!hasMore && totalCount > 0) {
        logger.info(
          `[ExplorePage AutoFetch] No more listings to fetch from server (hasMore is false). Total: ${allFetchedListings.length}`
        );
        setIsFetchingAll(false);
      }
    }
    // Reset isFetchingAll if primary loading state (isLoadingListingsOverall) becomes true
    if (isLoadingListingsOverall) {
      setIsFetchingAll(false);
    }
  }, [
    sessionStatus,
    currentBackendUserId,
    allFetchedListings.length,
    totalCount,
    hasMore,
    isLoadingMore,
    isListingsValidating,
    setSize,
    size,
    serverSideFilters,
    isLoadingListingsOverall,
    isFetchingAll, // Added isFetchingAll to prevent re-triggering while one auto-fetch cycle is running
  ]);

  // Reset isFetchingAll when isLoadingMore becomes false after a fetch
  useEffect(() => {
    if (!isLoadingMore && isFetchingAll) {
      setIsFetchingAll(false);
    }
  }, [isLoadingMore, isFetchingAll]);

  const displayedListings = useMemo(() => {
    // logger.info('[ExplorePage] Memoizing displayedListings. Input count:', allFetchedListings.length, 'Filters:', filterValues);
    return applyClientFilters(allFetchedListings, filterValues);
  }, [allFetchedListings, filterValues]);

  const handleFeedSelectInFilter = useCallback(
    (feed: Feed | null) => {
      setSelectedFeedObject(feed);
      const newFeedId = feed?.id || "";
      handleFilterChange({ feedId: newFeedId }); // This will update serverSideFilters via useMemo
      logger.info(
        `[ExplorePage] Feed selected: ${
          feed ? feed.name : "All Feeds"
        }. serverSideFilters will update. Refetch for feedId '${newFeedId}' will occur.`
      );
    },
    [handleFilterChange]
  );

  const handleLocalFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      handleFilterChange(newFilters);
      // logger.debug("[ExplorePage] Local granular filter changed. Client-side filtering will apply.");
    },
    [handleFilterChange]
  );

  const handleLocalFilterReset = useCallback(() => {
    handleFilterReset();
    setSelectedFeedObject(null);
    logger.info(
      "[ExplorePage] All filters reset. This may trigger server refetch if feedId changed to ''."
    );
  }, [handleFilterReset]);

  const handleRefreshAction = useCallback(() => {
    logger.info(
      "[ExplorePage] Manual refresh triggered. Re-fetching feeds and all listings from server."
    );
    setIsFetchingAll(false); // Reset auto-fetch state on manual refresh
    if (sessionStatus === "authenticated") {
      fetchFeeds();
    }
    refreshAllListingsFromServer();
  }, [fetchFeeds, refreshAllListingsFromServer, sessionStatus]);

  // Manual "Load More" is less relevant if auto-fetching all, but can be a fallback
  const handleManualLoadMore = useCallback(() => {
    if (hasMore && !isLoadingMore && !isListingsValidating) {
      logger.info(
        `[ExplorePage ManualLoadMore] Loading more. Current SWR size: ${size}, setting to ${
          size + 1
        }`
      );
      setSize(size + 1);
    }
  }, [hasMore, isLoadingMore, size, setSize, isListingsValidating]);

  const effectiveIsLoadingOverall =
    sessionStatus === "loading" || isLoadingFeeds || isLoadingListingsOverall;
  const displayError = feedsError || listingsError;

  const showLoadingModal =
    (sessionStatus === "loading" && !currentBackendUserId) ||
    (sessionStatus === "authenticated" && !currentBackendUserId) ||
    (effectiveIsLoadingOverall &&
      !displayError &&
      allFetchedListings.length === 0 &&
      !totalCount); // Show if truly initial loading state

  const loadingModalMessage =
    sessionStatus === "loading" && !currentBackendUserId
      ? "Loading Session..."
      : sessionStatus === "authenticated" && !currentBackendUserId
      ? "Finalizing Session..."
      : "Fetching Listings...";
  const loadingModalSubMessage =
    sessionStatus === "loading" && !currentBackendUserId
      ? "Please wait..."
      : sessionStatus === "authenticated" && !currentBackendUserId
      ? "Almost there!"
      : "Finding best spots...";

  if (showLoadingModal) {
    return (
      <LoadingStatusModal
        isOpen={true}
        onOpenChange={() => {}}
        statusMessage={loadingModalMessage}
        subMessage={loadingModalSubMessage}
      />
    );
  }

  if (sessionStatus === "unauthenticated") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center bg-white p-8 rounded-lg shadow-md">
          <h1 className="text-2xl font-bold text-primary mb-4">
            Access Denied
          </h1>
          <p className="text-gray-600 mb-6">
            Please sign in to explore listings.
          </p>
          <Button asChild>
            <Link href="/signin?callbackUrl=/explore">Sign In</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
            <div className="md:col-span-1 space-y-6 sticky top-20">
              <FeedFilter
                feeds={availableFeeds}
                selectedFeed={selectedFeedObject}
                onFeedSelect={handleFeedSelectInFilter}
                isLoading={isLoadingFeeds}
              />
              <FilterBar
                filterValues={filterValues}
                onFilterChange={handleLocalFilterChange}
                onFilterReset={handleLocalFilterReset}
                activeFilterCount={getActiveFilterCount()}
              />
            </div>
            <div className="md:col-span-3">
              {displayError && (
                <div className="text-center py-8 bg-red-50 p-4 rounded-md border border-red-200">
                  <p className="text-red-700 font-semibold">
                    Error:{" "}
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

              {/* Initial loading state for the very first fetch before any listings or totalCount */}
              {isLoadingListingsOverall &&
                allFetchedListings.length === 0 &&
                !totalCount &&
                !displayError && (
                  <LoadingStatusModal
                    isOpen={true}
                    onOpenChange={() => {}}
                    statusMessage="Fetching Initial Listings..."
                    subMessage="Please wait..."
                  />
                )}

              {/* No listings message: shown if not overall loading, no error, and client-filtered list is empty AND server also has no items for this broad query */}
              {!effectiveIsLoadingOverall &&
                !displayError &&
                totalCount === 0 &&
                allFetchedListings.length === 0 && (
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Available
                    </h3>
                    <p className="text-gray-500">
                      There are no listings for the selected feed or your
                      account yet.
                    </p>
                    <Button
                      onClick={handleRefreshAction}
                      variant="default"
                      className="mt-4"
                    >
                      Refresh
                    </Button>
                  </div>
                )}
              {/* No listings match client filters, but server might have items (or had items) */}
              {!effectiveIsLoadingOverall &&
                !displayError &&
                displayedListings.length === 0 &&
                totalCount > 0 && (
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Match Filters
                    </h3>
                    <p className="text-gray-500">
                      Try adjusting your filters or check back later.
                    </p>
                    {/* The "Load More" button will appear below if `hasMore` is true from server */}
                  </div>
                )}

              {(allFetchedListings.length > 0 || isLoadingMore) &&
              !displayError ? (
                <ListingsGrid
                  listings={displayedListings}
                  isLoading={
                    isLoadingMore ||
                    (isFetchingAll && allFetchedListings.length < totalCount)
                  } // Grid is loading if fetching more OR auto-fetching all
                  onRefresh={handleRefreshAction}
                  onLoadMore={handleManualLoadMore} // Manual load more can still be an option
                  hasMore={
                    hasMore &&
                    !(isFetchingAll && allFetchedListings.length < totalCount)
                  } // Only show manual load more if not auto-fetching or if auto-fetch is done but server still has more (edge case)
                />
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
