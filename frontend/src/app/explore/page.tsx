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
import { ListingsGrid } from "@/components/explore/listings/ListingGrid";
import { FilterBar } from "@/components/explore/filters/FilterBar";
import { ListYourSpacePromo } from "@/components/explore/ListYourSpacePromo";
import { Button } from "@/components/ui/button";
import logger from "@/utils/logger";
import Link from "next/link";
import { FilterValues } from "@/types/filters";
import { toast } from "sonner";
import { OnboardingWizard } from "@/components/explore/OnboardingWizard";
import { LoadingTips } from "@/components/explore/LoadingTips";
import {
  getOnboardingState,
  clearOnboardingState,
} from "@/utils/onboardingState";

// Helper to format date to YYYY-MM-DD for API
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
    logger.warn(
      "Invalid date provided for API formatting:",
      date,
      e instanceof Error ? e : String(e)
    );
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

function isErrorWithFileLineRef(
  error: unknown
): error is { fileLineRef: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "fileLineRef" in error &&
    typeof (error as { fileLineRef: unknown }).fileLineRef === "string"
  );
}

export default function ExplorePage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentBackendUserId = session?.user?.backendUserId;

  const [isCreatingFeedFromSavedState, setIsCreatingFeedFromSavedState] =
    useState(false);

  const {
    filterValues,
    handleFilterChange,
    handleFilterResetAndApply,
    getActiveFilterCount,
  } = useSearchAndFilter();

  const [currentSortBy, setCurrentSortBy] = useState<string>("newest");

  const {
    feeds: availableFeeds,
    feedsCacheKey,
    isLoading: isLoadingFeeds,
    error: feedsError,
    fetchFeeds,
    createFeed,
    isMutating: isCreatingFeed,
  } = useFeeds();

  const serverSideFilters: ServerSideFilterParams | null = useMemo(() => {
    if (sessionStatus !== "authenticated" || !currentBackendUserId) {
      return null;
    }

    let sortByApi: string | null = null;
    let sortOrderApi: "asc" | "desc" | null = null;

    if (currentSortBy === "newest") {
      sortByApi = "date";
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
      sortBy: sortByApi,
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
    return params;
  }, [filterValues, sessionStatus, currentBackendUserId, currentSortBy]);

  const {
    listings: allFetchedListings,
    error: listingsError,
    isLoading: isLoadingListingsOverall,
    isLoadingMore,
    hasMore,
    setSize,
    mutate: refreshAllListingsFromServer,
    isValidating: isListingsValidating,
    totalCount,
  } = useListings(serverSideFilters, feedsCacheKey);

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [prevBackendUserId, setPrevBackendUserId] = useState<
    string | undefined | null
  >(currentBackendUserId);
  const prevAvailableFeedsRef = useRef<Feed[]>([]);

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

  // Add polling for listings when feeds are processing
  useEffect(() => {
    let intervalId: NodeJS.Timeout | undefined;

    // Check if any feed is currently processing
    const hasProcessingFeeds = availableFeeds.some(
      (feed) =>
        feed.initialScrapeStatus &&
        [
          "PENDING",
          "FETCHING_LISTINGS",
          "PROCESSING_LISTINGS",
          "SAVING_LISTINGS",
        ].includes(feed.initialScrapeStatus)
    );

    if (hasProcessingFeeds) {
      // Poll listings every 5 seconds while feeds are processing
      intervalId = setInterval(() => {
        refreshAllListingsFromServer();
      }, 5000);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [availableFeeds, refreshAllListingsFromServer]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (
          firstEntry.isIntersecting &&
          hasMore &&
          !isLoadingMore &&
          !isListingsValidating
        ) {
          setSize((prevSize) => prevSize + 1);
        }
      },
      { threshold: 0.05, rootMargin: "300px" }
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

  useEffect(() => {
    if (currentBackendUserId && currentBackendUserId !== prevBackendUserId) {
      setCurrentSortBy("newest");
      handleFilterResetAndApply();
      if (sessionStatus === "authenticated") fetchFeeds();
    }
    setPrevBackendUserId(currentBackendUserId);
  }, [
    currentBackendUserId,
    prevBackendUserId,
    fetchFeeds,
    handleFilterResetAndApply,
    sessionStatus,
  ]);

  useEffect(() => {
    if (
      sessionStatus === "authenticated" &&
      currentBackendUserId &&
      !isCreatingFeedFromSavedState
    ) {
      const savedState = getOnboardingState();
      if (savedState) {
        setIsCreatingFeedFromSavedState(true);
        const handleSavedStateSubmit = async () => {
          try {
            const feedName = `Sublets in ${savedState.destination}`;
            await createFeed({
              name: feedName,
              destination: savedState.destination,
            });
            clearOnboardingState();
          } catch (error) {
            logger.error(
              "[ExplorePage] Failed to create feed from saved state:",
              error instanceof Error ? error : String(error)
            );
          } finally {
            setIsCreatingFeedFromSavedState(false);
          }
        };
        handleSavedStateSubmit();
      }
    }
  }, [
    sessionStatus,
    currentBackendUserId,
    createFeed,
    isCreatingFeedFromSavedState,
  ]);

  const displayedListings = useMemo(
    () => applyClientFilters(allFetchedListings, filterValues),
    [allFetchedListings, filterValues]
  );

  const handleLocalFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      handleFilterChange(newFilters);
    },
    [handleFilterChange]
  );

  const handleLocalFilterReset = useCallback(() => {
    handleFilterResetAndApply();
    setCurrentSortBy("newest");
  }, [handleFilterResetAndApply]);

  const handleRefreshAction = useCallback(() => {
    if (sessionStatus === "authenticated") {
      fetchFeeds();
    }
    refreshAllListingsFromServer();
  }, [fetchFeeds, refreshAllListingsFromServer, sessionStatus]);

  const handleSortChange = useCallback(
    (newSortValue: string) => {
      setCurrentSortBy(newSortValue);
    },
    [setCurrentSortBy]
  );

  const handleWizardSubmit = async (data: { destination: string }) => {
    const feedName = `Sublets in ${data.destination}`;
    await createFeed({ name: feedName, destination: data.destination });
  };

  const processingFeeds = useMemo(
    () =>
      availableFeeds.filter(
        (feed) =>
          feed.initialScrapeStatus &&
          !["COMPLETED", "FAILED", "NONE"].includes(feed.initialScrapeStatus)
      ),
    [availableFeeds]
  );

  const displayError = feedsError || listingsError;

  const showProcessingUI =
    isCreatingFeed ||
    processingFeeds.length > 0 ||
    isCreatingFeedFromSavedState;

  // RENDER LOGIC START
  // Only show loading for initial session load
  if (sessionStatus === "loading") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-full max-w-md">
          <LoadingTips />
        </div>
      </div>
    );
  }

  // Show wizard immediately if authenticated and no feeds exist
  // Don't wait for backend session - if feeds loaded and empty, show wizard
  if (
    sessionStatus === "authenticated" &&
    !isLoadingFeeds &&
    availableFeeds.length === 0 &&
    !showProcessingUI
  ) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <OnboardingWizard
          onSubmit={handleWizardSubmit}
          isSubmitting={isCreatingFeed || isCreatingFeedFromSavedState}
        />
      </div>
    );
  }

  // Show minimal loading only if feeds are actually loading
  if (
    sessionStatus === "authenticated" &&
    isLoadingFeeds &&
    availableFeeds.length === 0
  ) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-full max-w-md">
          <LoadingTips />
        </div>
      </div>
    );
  }

  if (showProcessingUI) {
    // Calculate overall progress across all processing feeds
    const totalFeeds = processingFeeds.length;
    const completedFeeds = availableFeeds.filter(
      (feed) => feed.initialScrapeStatus === "COMPLETED"
    ).length;
    const allFeeds = availableFeeds.length;

    // Calculate progress percentage (0-100)
    let progressPercentage = 0;
    if (totalFeeds > 0) {
      // Sum up individual feed progress
      const totalProgress = processingFeeds.reduce((sum, feed) => {
        return sum + (feed.initialScrapeProgress || 0);
      }, 0);
      progressPercentage = Math.round(totalProgress / totalFeeds);
    } else if (allFeeds > 0) {
      // All feeds are completed - force refresh
      progressPercentage = 100;
      setTimeout(() => {
        refreshAllListingsFromServer();
        fetchFeeds();
      }, 1000);
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-screen container mx-auto p-8">
        <h1 className="text-3xl text-center mb-2">
          {isCreatingFeed || isCreatingFeedFromSavedState
            ? "Setting up your search..."
            : "Scouring the market..."}
        </h1>
        <p className="text-gray-600 text-center mb-8">
          {isCreatingFeed || isCreatingFeedFromSavedState
            ? "We're creating your personalized feed"
            : "Hang tight! We're gathering listings from across the web"}
        </p>

        {/* Progress Bar */}
        <div className="w-full max-w-md mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>Progress</span>
            <span>{progressPercentage}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-primary h-3 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
          {totalFeeds > 0 && (
            <div className="mt-2 text-xs text-gray-500 text-center">
              Scraping {totalFeeds} source{totalFeeds !== 1 ? "s" : ""} •{" "}
              {completedFeeds} completed
            </div>
          )}
        </div>

        <div className="w-full max-w-md">
          <LoadingTips />
        </div>
      </div>
    );
  }

  // The old `showLoadingModal` block is now gone. The logic above handles all loading states.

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
            <div className="md:col-span-1 space-y-6 sticky top-20 h-[calc(100vh-10rem)] overflow-y-auto">
              <FilterBar
                filterValues={filterValues}
                onFilterChange={handleLocalFilterChange}
                onFilterReset={handleLocalFilterReset}
                activeFilterCount={getActiveFilterCount()}
              />
              <ListYourSpacePromo />
            </div>
            <div className="md:col-span-3">
              {displayError ? (
                <div className="text-center py-8 bg-red-50 p-4 rounded-md border border-red-200">
                  <p className="text-red-700 font-semibold">
                    Error:{" "}
                    {typeof displayError === "string"
                      ? displayError
                      : (displayError as Error).message}
                  </p>
                  {process.env.NODE_ENV === "development" &&
                    typeof displayError === "object" &&
                    isErrorWithFileLineRef(displayError) && (
                      <p className="text-sm mt-1 font-mono text-red-500">
                        at {displayError.fileLineRef}
                      </p>
                    )}
                  <Button
                    onClick={handleRefreshAction}
                    variant="outline"
                    className="mt-4"
                  >
                    Try Again
                  </Button>
                </div>
              ) : (
                <>
                  {isLoadingListingsOverall &&
                  allFetchedListings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-[400px] w-full">
                      <div className="w-full max-w-md">
                        <LoadingTips />
                      </div>
                    </div>
                  ) : totalCount === 0 && allFetchedListings.length === 0 ? (
                    <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300">
                      <h3 className="text-xl font-semibold text-gray-700 mb-2">
                        No Listings Found
                      </h3>
                      <p className="text-gray-500">
                        Try adjusting your filters or check back later.
                      </p>
                    </div>
                  ) : (
                    <>
                      {displayedListings.length > 0 || totalCount > 0 ? (
                        <ListingsGrid
                          listings={displayedListings}
                          isLoading={isLoadingMore}
                          sortBy={currentSortBy}
                          onSortByChange={handleSortChange}
                        />
                      ) : (
                        <div className="text-center py-10 bg-white p-6 rounded-lg border border-dashed border-gray-300 mt-4">
                          <h3 className="text-xl font-semibold text-gray-700 mb-2">
                            No Listings Match Your Specific Filters
                          </h3>
                          <p className="text-gray-500">
                            Try adjusting the filters in the sidebar.
                          </p>
                        </div>
                      )}
                      <div
                        ref={loadMoreRef}
                        className="py-8 text-center min-h-[100px] bg-gray-50/50"
                      >
                        {isLoadingMore ? (
                          <div className="flex flex-col items-center justify-center space-y-3">
                            <div className="relative">
                              <div className="w-8 h-8 border-4 border-primary/30 rounded-full animate-spin">
                                <div className="absolute inset-0 border-t-4 border-primary rounded-full"></div>
                              </div>
                            </div>
                            <p className="text-sm text-gray-600 font-medium">
                              Loading more listings...
                            </p>
                          </div>
                        ) : !hasMore && allFetchedListings.length > 0 ? (
                          <div className="flex flex-col items-center justify-center space-y-2">
                            <p className="text-sm text-gray-500">
                              You&apos;ve reached the end
                            </p>
                            <div className="h-px w-16 bg-gray-200"></div>
                          </div>
                        ) : hasMore && allFetchedListings.length > 0 ? (
                          <div className="flex flex-col items-center justify-center space-y-2 opacity-70 hover:opacity-100 transition-opacity">
                            <p className="text-sm text-gray-600">
                              Scroll to load more listings
                            </p>
                            <svg
                              className="w-5 h-5 text-gray-400 animate-bounce"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 14l-7 7m0 0l-7-7m7 7V3"
                              />
                            </svg>
                          </div>
                        ) : null}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
