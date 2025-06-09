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
import { OnboardingWizard } from "@/components/explore/OnboardingWizard";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { Loader2 } from "lucide-react";
import { PlaceAutocomplete } from "@/components/explore/places-autocomplete";

// Helper to format date to YYYY-MM-dd for API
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
    filterValues, // UI state of filters
    handleFilterChange, // Updates UI state, does NOT trigger server fetch directly
    handleFilterResetAndApply, // Resets UI state and triggers server fetch with defaults
    getActiveFilterCount,
  } = useSearchAndFilter();

  // State for sorting, managed by ExplorePage
  const [currentSortBy, setCurrentSortBy] = useState<string>("newest"); // 'newest', 'price-low', 'price-high'

  const {
    feeds: availableFeeds,
    feedsCacheKey,
    isLoading: isLoadingFeeds,
    error: feedsError,
    fetchFeeds,
    createFeed,
    isMutating: isCreatingFeed,
    deleteFeed,
  } = useFeeds();

  // Construct serverSideFilters from filterValues AND currentSortBy
  const serverSideFilters: ServerSideFilterParams | null = useMemo(() => {
    if (sessionStatus !== "authenticated" || !currentBackendUserId) {
      return null; // Don't prepare filters if not authenticated
    }

    let sortByApi: string | null = null;
    let sortOrderApi: "asc" | "desc" | null = null;

    if (currentSortBy === "newest") {
      sortByApi = "date"; // Assuming 'date' maps to postTime or createdAt on backend
      sortOrderApi = "desc";
    } else if (currentSortBy === "price-low") {
      sortByApi = "price";
      sortOrderApi = "asc";
    } else if (currentSortBy === "price-high") {
      sortByApi = "price";
      sortOrderApi = "desc";
    }

    const params: ServerSideFilterParams = {
      feedId: filterValues.feedId || null,
      price_min: filterValues.priceMin,
      price_max: filterValues.priceMax,
      rooms: filterValues.rooms,
      bathrooms: filterValues.bathrooms,
      keywords: filterValues.keywords || filterValues.city || null,
      location: filterValues.city || null,
      availableFrom: formatDateForApi(filterValues.startDate),
      availableTo: formatDateForApi(filterValues.endDate),
      source: filterValues.source || null,
      intent: filterValues.intent || null,
      sortBy: sortByApi, // Add sort parameters
      sortOrder: sortOrderApi,
    };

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
    logger.debug("[ExplorePage] serverSideFilters updated:", params);
    return params;
  }, [filterValues, sessionStatus, currentBackendUserId, currentSortBy]); // Added currentSortBy

  const {
    listings: allFetchedListings,
    error: listingsError,
    isLoading: isLoadingListingsOverall, // This is the primary loading indicator from useListings
    isLoadingMore,
    hasMore,
    size,
    setSize,
    mutate: refreshAllListingsFromServer,
    isValidating: isListingsValidating,
    totalCount,
  } = useListings(serverSideFilters, feedsCacheKey);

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
      refreshAllListingsFromServer(); // Revalidates listings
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
        const firstEntry = entries[0];
        if (
          firstEntry.isIntersecting &&
          hasMore &&
          !isLoadingMore && // Use useListings' isLoadingMore
          !isListingsValidating // And SWR's isValidating
        ) {
          logger.info(
            "[ExplorePage] Intersection observer: Loading more listings..."
          );
          setSize((prevSize) => prevSize + 1);
        }
      },
      {
        threshold: 0.1, // How much of the element is visible
        rootMargin: "100px", // Start loading when 100px from viewport edge
      }
    );

    const currentRef = loadMoreRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [hasMore, isLoadingMore, isListingsValidating, setSize]);

  // Effect to refresh data when user session changes
  useEffect(() => {
    if (currentBackendUserId && currentBackendUserId !== prevBackendUserId) {
      logger.info(
        `[ExplorePage] User session changed. Old: ${prevBackendUserId}, New: ${currentBackendUserId}. Refreshing data.`
      );
      setCurrentSortBy("newest"); // Reset sort on user change
      handleFilterResetAndApply(); // This will reset filters and trigger refetch with new user context
      if (sessionStatus === "authenticated") fetchFeeds(); // Refetch feeds for new user
      setSelectedFeedObject(null);
    }
    setPrevBackendUserId(currentBackendUserId);
  }, [
    currentBackendUserId,
    prevBackendUserId,
    fetchFeeds,
    handleFilterResetAndApply, // Ensure this resets serverSideFilters correctly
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
    // Client-side filters (like amenities) are applied here AFTER server-side fetching and sorting
    return applyClientFilters(allFetchedListings, filterValues);
  }, [allFetchedListings, filterValues]);

  // Handler for selecting a feed from the FeedFilter component
  const handleFeedSelectInFilter = useCallback(
    (feed: Feed | null) => {
      setSelectedFeedObject(feed);
      const newFeedId = feed?.id || "";
      // This updates UI filter state, which then updates serverSideFilters, triggering useListings effect
      handleFilterChange({ feedId: newFeedId });
      logger.info(
        `[ExplorePage] Feed selected: ${
          feed ? feed.name : "All Feeds"
        }. serverSideFilters will update. Refetch for feedId '${newFeedId}' will occur.`
      );
    },
    [handleFilterChange]
  );

  // Handler for changes in the FilterBar component (e.g. price, rooms)
  const handleLocalFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      handleFilterChange(newFilters);
      logger.debug(
        "[ExplorePage] Local granular filter changed. Server refetch will occur via serverSideFilters update."
      );
    },
    [handleFilterChange]
  );

  const handleLocalFilterReset = useCallback(() => {
    handleFilterResetAndApply(); // This resets serverSideFilters to default and triggers refetch
    setSelectedFeedObject(null);
    setCurrentSortBy("newest"); // Reset sort to default
    logger.info(
      "[ExplorePage] All filters reset. This will trigger server refetch with default filters and sort."
    );
  }, [handleFilterResetAndApply]);

  const handleRefreshAction = useCallback(() => {
    logger.info(
      "[ExplorePage] Manual refresh triggered. Re-fetching feeds and listings from server."
    );
    if (sessionStatus === "authenticated") {
      fetchFeeds(); // Refetch list of available feeds
    }
    refreshAllListingsFromServer(); // SWR revalidation for listings (will use current serverSideFilters)
  }, [fetchFeeds, refreshAllListingsFromServer, sessionStatus]);

  // Handler for sort changes from ListingsGrid
  const handleSortChange = useCallback(
    (newSortValue: string) => {
      logger.info(
        `[ExplorePage] Sort changed to: ${newSortValue}. This will update serverSideFilters and trigger refetch from page 1.`
      );
      setCurrentSortBy(newSortValue);
      // setSize(1) will effectively be called by useListings's useEffect due to serverSideFilters changing.
    },
    [setCurrentSortBy]
  );

  const handleFeedDelete = useCallback(
    async (feedId: string) => {
      const success = await deleteFeed(feedId);
      if (success) {
        toast.success("Location deleted successfully");
        // If the deleted feed was selected, clear the selection
        if (selectedFeedObject?.id === feedId) {
          setSelectedFeedObject(null);
          handleFilterChange({ feedId: "" });
        }
      } else {
        toast.error("Failed to delete location");
      }
    },
    [deleteFeed, selectedFeedObject, handleFilterChange]
  );

  const effectiveIsLoadingOverall =
    sessionStatus === "loading" || isLoadingFeeds || isLoadingListingsOverall;

  const displayError = feedsError || listingsError;

  const showLoadingModal =
    (sessionStatus === "loading" && !currentBackendUserId) || // Initial NextAuth loading
    (sessionStatus === "authenticated" && !currentBackendUserId) || // Backend user ID not yet in session
    (isLoadingListingsOverall &&
      allFetchedListings.length === 0 &&
      !displayError &&
      totalCount === 0); // Initial listings load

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

  // The wizard submission handler
  const handleWizardSubmit = async (data: { destination: string }) => {
    const feedName = `Sublets in ${data.destination}`;
    await createFeed({ name: feedName, destination: data.destination });
    // The useFeeds hook will automatically update the `feeds` state,
    // which will trigger a re-render to hide the wizard and show the loading state.
  };

  // Find any feeds that are currently processing
  const processingFeeds = useMemo(
    () =>
      availableFeeds.filter(
        (feed) =>
          feed.initialScrapeStatus &&
          !["COMPLETED", "FAILED", "NONE"].includes(feed.initialScrapeStatus)
      ),
    [availableFeeds]
  );

  if (isLoadingFeeds) {
    // Show a full-page loader while checking for existing feeds
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // If there are no feeds and none are being created, show the wizard
  if (availableFeeds.length === 0 && !isCreatingFeed) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <OnboardingWizard
          onSubmit={handleWizardSubmit}
          isSubmitting={isCreatingFeed}
        />
      </div>
    );
  }

  // If feeds are processing, show the loading tips
  if (processingFeeds.length > 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen container mx-auto p-8">
        <h1 className="text-2xl font-bold text-center mb-2">
          Finding you the best places...
        </h1>
        <p className="text-gray-600 text-center mb-8">
          This may take a minute. Feel free to grab a coffee!
        </p>
        <div className="w-full max-w-md">
          <LoadingTips />
        </div>
      </div>
    );
  }

  if (showLoadingModal) {
    return (
      <div className="fixed inset-0 bg-background/80 z-[100]">
        {" "}
        {/* Ensure high z-index */}
        <div className="fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%]">
          <div className="w-[300px] md:w-[400px] bg-white rounded-lg flex flex-col items-center justify-center space-y-4 p-8 border">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <h2 className="text-xl font-semibold text-gray-900">
              {loadingModalMessage}
            </h2>
            <p className="text-gray-500 text-center">
              {loadingModalSubMessage}
            </p>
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
            <div className="md:col-span-1 space-y-6 sticky top-20 h-[calc(100vh-10rem)] overflow-y-auto">
              {/* FeedFilter temporarily disabled
              <FeedFilter
                feeds={availableFeeds}
                selectedFeed={selectedFeedObject}
                onFeedSelect={handleFeedSelectInFilter}
                onDelete={handleFeedDelete}
                isLoading={isLoadingFeeds}
              />
              */}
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

              {/* Loading spinner for initial listings load OR when server filters change and no data yet */}
              {isLoadingListingsOverall &&
                allFetchedListings.length === 0 &&
                !displayError && (
                  <div className="flex items-center justify-center h-[400px] w-full">
                    <div className="flex flex-col items-center space-y-4">
                      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                      <p className="text-gray-500">Loading listings...</p>
                    </div>
                  </div>
                )}

              {/* Message when no listings match server-side filters AT ALL */}
              {!isLoadingListingsOverall &&
                !displayError &&
                totalCount === 0 &&
                allFetchedListings.length === 0 && (
                  <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Listings Found
                    </h3>
                    <p className="text-gray-500">
                      Try adjusting your global filters (like feed selection) or
                      check back later.
                    </p>
                  </div>
                )}

              {/* Grid and Load More Section - Render if not in full page error, and either not loading or already has some listings */}
              {(!isLoadingListingsOverall || allFetchedListings.length > 0) &&
                !displayError && (
                  <>
                    {/* Render grid only if there are listings to display OR (if server has items AND we are not in initial full load) */}
                    {(displayedListings.length > 0 ||
                      (totalCount > 0 && !isLoadingListingsOverall)) && (
                      <ListingsGrid
                        listings={displayedListings} // Pass client-filtered listings if any, or server-fetched ones
                        isLoading={isLoadingMore} // Grid shows its own 'loading more items' indicator based on this
                        hasMore={hasMore}
                        sortBy={currentSortBy}
                        onSortByChange={handleSortChange}
                      />
                    )}

                    {/* Message when client-side filters result in no displayed listings, but server had items */}
                    {!isLoadingListingsOverall && // Not loading initial/broad
                      allFetchedListings.length > 0 && // Server fetched some listings for broader filters
                      displayedListings.length === 0 && // Client filters resulted in empty display
                      totalCount > 0 && // Server confirms items exist for broader filters
                      !displayError && (
                        <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300 mt-4">
                          <h3 className="text-xl font-semibold text-gray-700 mb-2">
                            No Listings Match Your Specific Filters
                          </h3>
                          <p className="text-gray-500">
                            Try adjusting the filters in the sidebar (e.g.,
                            amenities, date range).
                          </p>
                        </div>
                      )}

                    {/* Infinite Scroll Trigger and its Loading Indicator */}
                    <div
                      ref={loadMoreRef}
                      className="py-8 text-center min-h-[100px] bg-gray-50/50"
                    >
                      {isLoadingMore ? ( // Show if actively fetching next page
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
                      ) : !hasMore && allFetchedListings.length > 0 ? ( // Show if no more AND some items were loaded
                        <p className="text-gray-500 italic">
                          All listings loaded.
                        </p>
                      ) : hasMore && allFetchedListings.length > 0 ? ( // Show if more exist AND some items loaded
                        <p className="text-gray-500">
                          Scroll down to load more.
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
