// frontend/src/app/explore/page.tsx
"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useSession } from "next-auth/react";
import useListings, { ServerSideFilterParams } from "@/hooks/useListings";
import useFeeds from "@/hooks/useFeeds";
import { useSearchAndFilter } from "@/hooks/useSearchAndFilter";
import { Feed } from "@/types/feed";
import { Listing, ListingIntent, ListingSource } from "@/types"; // Import enums
import { LoadingStatusModal } from "@/components/ui/loading-status-modal";
import { FeedFilter } from "@/components/filters/FeedFilter";
import { ListingsGrid } from "@/components/explore/listings/ListingGrid";
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { Button } from "@/components/ui/button";
import logger from "@/utils/logger";
import Link from "next/link";
import { FilterValues } from "@/types/filters"; // Ensure this is imported

// Helper to format date to YYYY-MM-DD for API
const formatDateForApi = (
  date: Date | string | undefined
): string | undefined => {
  if (!date) return undefined;
  try {
    const d = new Date(date);
    // Check if date is valid before formatting
    if (isNaN(d.getTime())) return undefined;
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    return `${year}-${month}-${day}`;
  } catch (e) {
    logger.warn("Invalid date provided for API formatting:", date, e);
    return undefined;
  }
};

const applyClientFilters = (
  allListings: Listing[],
  filters: FilterValues
): Listing[] => {
  if (!allListings || allListings.length === 0) return [];
  // Client-side filters are now secondary, applied after server has done primary filtering.
  // This function can be simplified or used for highly dynamic UI-only filters.
  // For now, keeping it for potential minor client-side refinements.

  return allListings.filter((listing) => {
    if (!listing) return false;

    // Example: Client-side amenity filtering (if not done on server)
    if (filters.amenities && filters.amenities.length > 0) {
      if (
        !listing.amenities ||
        !Array.isArray(listing.amenities) ||
        !filters.amenities.every((fav) => listing.amenities.includes(fav))
      ) {
        return false;
      }
    }

    // Date range check (can be a secondary check or if server doesn't do precise overlap)
    // This logic ensures the listing's availability overlaps with the selected filter range.
    if (filters.startDate || filters.endDate) {
      const listingStart = listing.availableFrom
        ? new Date(listing.availableFrom)
        : null;
      const listingEnd = listing.availableTo
        ? new Date(listing.availableTo)
        : null;
      const filterStart = filters.startDate
        ? new Date(filters.startDate)
        : null;
      const filterEnd = filters.endDate ? new Date(filters.endDate) : null;

      if (!listingStart || !listingEnd) return false; // Listing must have a valid range

      // Check for overlap:
      // Listing starts after filter ends OR Listing ends before filter starts
      if (filterEnd && listingStart > filterEnd) return false;
      if (filterStart && listingEnd < filterStart) return false;
    }

    // Other client-side specific filters can be added here if necessary.
    // However, most heavy filtering (price, rooms, keywords, core dates)
    // should now be handled by the server.

    return true;
  });
};

export default function ExplorePage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentBackendUserId = session?.user?.backendUserId;

  const [selectedFeedObject, setSelectedFeedObject] = useState<Feed | null>(
    null
  );

  const {
    filterValues,
    handleFilterChange,
    handleFilterResetAndApply,
    getActiveFilterCount,
  } = useSearchAndFilter();

  const {
    feeds: availableFeeds,
    isLoading: isLoadingFeeds,
    error: feedsError,
    fetchFeeds,
  } = useFeeds();

  // Construct serverSideFilters from filterValues
  const serverSideFilters: ServerSideFilterParams | null = useMemo(() => {
    if (sessionStatus !== "authenticated" || !currentBackendUserId) {
      return null; // Don't prepare filters if not authenticated
    }
    const params: ServerSideFilterParams = {
      feedId: filterValues.feedId || null, // Use null if empty string for clarity
      price_min: filterValues.priceMin,
      price_max: filterValues.priceMax,
      rooms: filterValues.rooms,
      bathrooms: filterValues.bathrooms,
      // Combine city and keywords for a general 'keywords' search on backend
      // The backend can then decide to search title, description, city, etc.
      keywords: filterValues.keywords || filterValues.city || null,
      location: filterValues.city || null, // Keep explicit location if backend uses it separately
      availableFrom: formatDateForApi(filterValues.startDate),
      availableTo: formatDateForApi(filterValues.endDate),
      source: filterValues.source || null,
      intent: filterValues.intent || null,
      // amenities: filterValues.amenities // Example if sending amenities to server
    };

    // Remove undefined/null keys to keep query clean
    Object.keys(params).forEach((key) => {
      const K = key as keyof ServerSideFilterParams;
      if (
        params[K] === undefined ||
        params[K] === null ||
        String(params[K]).trim() === ""
      ) {
        delete params[K];
      }
    });
    return params;
  }, [filterValues, sessionStatus, currentBackendUserId]);

  const {
    listings: allFetchedListings, // This is the raw, paginated list from server
    error: listingsError,
    isLoading: isLoadingListingsOverall, // True initial loading or when filters change
    isLoadingMore, // True when SWR is fetching subsequent pages
    hasMore, // True if server indicates more pages are available
    size, // Current number of pages fetched by SWR
    setSize, // Function to tell SWR to fetch more pages
    mutate: refreshAllListingsFromServer, // SWR mutate to revalidate
    isValidating: isListingsValidating, // True if SWR is validating (fetching)
    totalCount, // Total listings matching server-side filters
  } = useListings(serverSideFilters); // Pass the server-side filters here

  const [prevBackendUserId, setPrevBackendUserId] = useState<
    string | undefined | null
  >(currentBackendUserId);

  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Add intersection observer for infinite scrolling
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        logger.info("[ExplorePage] Intersection observer triggered", {
          isIntersecting: first.isIntersecting,
          hasMore,
          isLoadingMore,
          isListingsValidating,
          currentSize: size,
        });

        if (
          first.isIntersecting &&
          hasMore &&
          !isLoadingMore &&
          !isListingsValidating
        ) {
          logger.info("[ExplorePage] Loading more listings...");
          setSize(size + 1);
        }
      },
      {
        threshold: 0.1,
        rootMargin: "100px", // Start loading when user is 100px from the bottom
      }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
      logger.info(
        "[ExplorePage] Intersection observer attached to loadMoreRef"
      );
    }

    return () => {
      if (loadMoreRef.current) {
        observer.unobserve(loadMoreRef.current);
        logger.info("[ExplorePage] Intersection observer detached");
      }
    };
  }, [hasMore, isLoadingMore, isListingsValidating, setSize, size]);

  // Effect to refresh data when user session changes
  useEffect(() => {
    if (currentBackendUserId && currentBackendUserId !== prevBackendUserId) {
      logger.info(
        `[ExplorePage] User session changed. Old: ${prevBackendUserId}, New: ${currentBackendUserId}. Refreshing data.`
      );
      refreshAllListingsFromServer(); // Revalidate listings for new user
      if (sessionStatus === "authenticated") fetchFeeds(); // Fetch feeds for new user
      setSelectedFeedObject(null); // Reset selected feed
      handleFilterResetAndApply(); // Reset all filters
    }
    setPrevBackendUserId(currentBackendUserId);
  }, [
    currentBackendUserId,
    prevBackendUserId,
    refreshAllListingsFromServer,
    fetchFeeds,
    handleFilterResetAndApply,
    sessionStatus,
  ]);

  // Client-side filtering applied to the listings fetched from the server
  const displayedListings = useMemo(() => {
    logger.debug(
      "[ExplorePage] Memoizing displayedListings. Input count:",
      allFetchedListings.length,
      "Client Filters:",
      filterValues
    );
    return applyClientFilters(allFetchedListings, filterValues);
  }, [allFetchedListings, filterValues]);

  // Handler for selecting a feed from the FeedFilter component
  const handleFeedSelectInFilter = useCallback(
    (feed: Feed | null) => {
      setSelectedFeedObject(feed);
      const newFeedId = feed?.id || ""; // Empty string for "All Feeds"
      // This will update filterValues, which in turn updates serverSideFilters,
      // triggering useListings to refetch from page 1.
      handleFilterChange({ feedId: newFeedId });
      logger.info(
        `[ExplorePage] Feed selected: ${
          feed ? feed.name : "All Feeds"
        }. serverSideFilters will update. Refetch for feedId '${newFeedId}' will occur.`
      );
    },
    [handleFilterChange]
  );

  // Handler for changes in the FilterBar component
  const handleLocalFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      // This updates filterValues, leading to serverSideFilters update and data refetch.
      // Also, client-side filtering (applyClientFilters) will re-run.
      handleFilterChange(newFilters);
      logger.debug(
        "[ExplorePage] Local granular filter changed. Server refetch will occur, then client-side filtering."
      );
    },
    [handleFilterChange]
  );

  // Handler for resetting all filters
  const handleLocalFilterReset = useCallback(() => {
    handleFilterResetAndApply(); // Resets filterValues
    setSelectedFeedObject(null); // Resets selected feed
    // serverSideFilters will update to minimal/default, triggering refetch.
    logger.info(
      "[ExplorePage] All filters reset. This will trigger server refetch with default/minimal filters."
    );
  }, [handleFilterResetAndApply]);

  // Handler for manually refreshing data
  const handleRefreshAction = useCallback(() => {
    logger.info(
      "[ExplorePage] Manual refresh triggered. Re-fetching feeds and listings from server."
    );
    if (sessionStatus === "authenticated") {
      fetchFeeds();
    }
    refreshAllListingsFromServer(); // SWR revalidation for listings
  }, [fetchFeeds, refreshAllListingsFromServer, sessionStatus]);

  // Determine overall loading state for the page
  const effectiveIsLoadingOverall =
    sessionStatus === "loading" || // NextAuth session is loading
    isLoadingFeeds; // Feeds are loading

  const displayError = feedsError || listingsError;

  // Conditions for showing the main loading modal - only for initial session/feed loading
  const showLoadingModal =
    (sessionStatus === "loading" && !currentBackendUserId) || // Session loading, no user yet
    (sessionStatus === "authenticated" && !currentBackendUserId) || // Authenticated but backend user ID not yet available
    (effectiveIsLoadingOverall && // General loading
      !displayError && // No errors
      allFetchedListings.length === 0 && // No listings fetched yet
      totalCount === 0); // Server hasn't reported any total count yet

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
      <div className="fixed inset-0 bg-background/80">
        <div className="fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%]">
          <div className="w-[400px] h-[400px] bg-white rounded-lg flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <h2 className="text-xl font-semibold text-gray-900">
              {loadingModalMessage}
            </h2>
            <p className="text-gray-500">{loadingModalSubMessage}</p>
          </div>
        </div>
      </div>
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
            {/* Filters Sidebar */}
            <div className="md:col-span-1 space-y-6 sticky top-20">
              {" "}
              {/* Made sidebar sticky */}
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

            {/* Listings Area */}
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

              {/* Loading spinner for listings */}
              {isListingsValidating && allFetchedListings.length === 0 && (
                <div className="flex items-center justify-center h-[400px] w-full">
                  <div className="flex flex-col items-center space-y-4">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                    <p className="text-gray-500">Loading listings...</p>
                  </div>
                </div>
              )}

              {/* Message when no listings match server-side filters */}
              {!isLoadingListingsOverall && // Not in initial load for this filter set
                !displayError &&
                totalCount === 0 && // Server confirms no items for these broad filters
                allFetchedListings.length === 0 && ( // And nothing fetched
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Found
                    </h3>
                    <p className="text-gray-500">
                      No listings match the current broad filters (e.g.,
                      selected feed).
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

              {/* Message when listings exist on server, but client-side filters yield no results */}
              {!isLoadingListingsOverall && // Not in initial load
                !displayError &&
                allFetchedListings.length > 0 && // Listings were fetched from server
                displayedListings.length === 0 && // But client-side filters hide them all
                totalCount > 0 && ( // And server did have items
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Match Your Specific Filters
                    </h3>
                    <p className="text-gray-500">
                      Try adjusting the filters in the sidebar (e.g., amenities,
                      date range).
                    </p>
                  </div>
                )}

              {/* Render ListingsGrid if there are listings to display or if loading more */}
              {(!isLoadingListingsOverall || allFetchedListings.length > 0) && // Render if not initial loading OR if some listings already exist
                !displayError &&
                totalCount > 0 && ( // And no error, and server reported some items for the broad filters
                  <>
                    <ListingsGrid
                      listings={displayedListings} // Pass client-filtered listings
                      isLoading={
                        isLoadingMore ||
                        (isListingsValidating &&
                          allFetchedListings.length === 0)
                      } // Grid is loading if fetching more OR initial validation for current filters
                      onRefresh={handleRefreshAction}
                      hasMore={hasMore}
                    />

                    {/* Loading indicator and "No more listings" message */}
                    <div
                      ref={loadMoreRef}
                      className="py-8 text-center min-h-[100px] bg-gray-50/50"
                    >
                      {isLoadingMore ? (
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <div className="flex space-x-1">
                            <div className="w-3 h-3 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                            <div className="w-3 h-3 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                            <div className="w-3 h-3 bg-primary rounded-full animate-bounce"></div>
                          </div>
                          <p className="text-sm text-gray-500">
                            Loading more listings...
                          </p>
                        </div>
                      ) : !hasMore && displayedListings.length > 0 ? (
                        <p className="text-gray-500 italic">
                          No more listings to load
                        </p>
                      ) : hasMore ? (
                        <p className="text-gray-500">
                          Scroll down to load more
                        </p>
                      ) : null}
                    </div>
                  </>
                )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
