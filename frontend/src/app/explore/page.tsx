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
import { Listing } from "@/types";
import { FeedFilter } from "@/components/filters/FeedFilter";
import { ListingsGrid } from "@/components/explore/listings/ListingGrid";
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { Button } from "@/components/ui/button";
import logger from "@/utils/logger";
import Link from "next/link";
import { FilterValues } from "@/types/filters";
import { toast } from "sonner";

// Helper to format date to yyyy-MM-dd for API
const formatDateForApi = (
  date: Date | string | undefined
): string | undefined => {
  if (!date) return undefined;
  try {
    const d = new Date(date);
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

  return allListings.filter((listing) => {
    if (!listing) return false;
    if (filters.amenities && filters.amenities.length > 0) {
      if (
        !listing.amenities ||
        !Array.isArray(listing.amenities) ||
        !filters.amenities.every((fav) => listing.amenities.includes(fav))
      ) {
        return false;
      }
    }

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

      if (!listingStart || !listingEnd) return false;

      if (filterEnd && listingStart > filterEnd) return false;
      if (filterStart && listingEnd < filterStart) return false;
    }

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

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const prevAvailableFeedsRef = useRef<Feed[]>([]);

  // Effect to detect feed processing completion and refresh listings
  useEffect(() => {
    const newlyCompletedFeeds: Feed[] = [];

    if (prevAvailableFeedsRef.current.length > 0) {
      availableFeeds.forEach((currentFeed) => {
        const prevFeed = prevAvailableFeedsRef.current.find(
          (pf) => pf.id === currentFeed.id
        );
        if (prevFeed) {
          const wasProcessing =
            prevFeed.initialScrapeStatus &&
            !["COMPLETED", "FAILED", "NONE"].includes(
              prevFeed.initialScrapeStatus
            );
          const isNowCompleted =
            currentFeed.initialScrapeStatus === "COMPLETED";

          if (wasProcessing && isNowCompleted) {
            newlyCompletedFeeds.push(currentFeed);
          }
        }
      });
    }

    if (newlyCompletedFeeds.length > 0) {
      logger.info(
        `[ExplorePage] Feeds (${newlyCompletedFeeds
          .map((f) => f.name)
          .join(", ")}) completed processing. Triggering listings refresh.`
      );
      refreshAllListingsFromServer();
      toast.success(
        `${
          newlyCompletedFeeds.length > 1 ? "Feeds" : "Feed"
        } "${newlyCompletedFeeds
          .map((f) => f.name)
          .join(", ")}" finished processing. Listings updated!`
      );
    }

    prevAvailableFeedsRef.current = JSON.parse(JSON.stringify(availableFeeds));
  }, [availableFeeds, refreshAllListingsFromServer]);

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
        rootMargin: "100px",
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
      refreshAllListingsFromServer();
      if (sessionStatus === "authenticated") fetchFeeds();
      setSelectedFeedObject(null);
      handleFilterResetAndApply();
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
      const newFeedId = feed?.id || "";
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

  const handleLocalFilterReset = useCallback(() => {
    handleFilterResetAndApply();
    setSelectedFeedObject(null);
    logger.info(
      "[ExplorePage] All filters reset. This will trigger server refetch with default/minimal filters."
    );
  }, [handleFilterResetAndApply]);

  const handleRefreshAction = useCallback(() => {
    logger.info(
      "[ExplorePage] Manual refresh triggered. Re-fetching feeds and listings from server."
    );
    if (sessionStatus === "authenticated") {
      fetchFeeds();
    }
    refreshAllListingsFromServer(); // SWR revalidation for listings
  }, [fetchFeeds, refreshAllListingsFromServer, sessionStatus]);

  const effectiveIsLoadingOverall =
    sessionStatus === "loading" || isLoadingFeeds;

  const displayError = feedsError || listingsError;

  const showLoadingModal =
    (sessionStatus === "loading" && !currentBackendUserId) ||
    (sessionStatus === "authenticated" && !currentBackendUserId) ||
    (effectiveIsLoadingOverall &&
      !displayError &&
      allFetchedListings.length === 0 &&
      totalCount === 0);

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
      <div className="flex flex-grow flex-col items-center justify-center p-4">
        <div className="w-full max-w-[400px] space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              Access Denied
            </h1>
            <p className="text-sm text-muted-foreground">
              Please sign in to explore listings.
            </p>
          </div>
          <Button asChild className="w-full">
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
                      Try adjusting your filters or check back later.
                    </p>
                  </div>
                )}

              {!isLoadingListingsOverall &&
                !displayError &&
                allFetchedListings.length > 0 &&
                displayedListings.length === 0 &&
                totalCount > 0 && (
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

              {(!isLoadingListingsOverall || allFetchedListings.length > 0) &&
                !displayError &&
                totalCount > 0 && (
                  <>
                    <ListingsGrid
                      listings={displayedListings}
                      isLoading={
                        isLoadingMore ||
                        (isListingsValidating &&
                          allFetchedListings.length === 0)
                      }
                      onRefresh={handleRefreshAction}
                      hasMore={hasMore}
                    />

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
