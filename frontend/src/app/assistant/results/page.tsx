/** @jsxImportSource react */
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import { Listing } from "@/types";
import { ListingCard } from "@/components/explore/listings/ListingCard";
import { ChatInterface } from "@/components/assistant/ChatInterface";
import { PreferencesModal } from "@/components/assistant/PreferencesModal";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import { transformPreferencesToBackend } from "@/utils/listingTransformer";
import { Button } from "@/components/ui/button";
import {
  AdjustmentsHorizontalIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { MapPinIcon as MapPinIconSolid } from "@heroicons/react/24/solid";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { AssistantAPI } from "@/lib/assistant-api";
import { toast } from "sonner";
import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { CitiesAPI, City } from "@/lib/cities-api";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { SearchMetadata } from "@/types/listing";

export default function AssistantResultsPage() {
  const router = useRouter();
  const { status } = useSession();
  const {
    getPinnedListings,
    replaceAllPinnedListings,
    unpinListing,
    reorderPinnedListings,
    checkPinnedStatus,
    refreshTrigger,
  } = usePinnedListings();

  const [isLoading, setIsLoading] = useState(true);
  const [allAvailableListings, setAllAvailableListings] = useState<Listing[]>(
    []
  );
  const [otherListings, setOtherListings] = useState<Listing[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [userCities, setUserCities] = useState<City[]>([]);
  const [searchMetadata, setSearchMetadata] = useState<SearchMetadata | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  // Removed savedListingIds - using pinned functionality instead
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  // Dynamically calculate top listings based on current pinned status
  const topListings = useMemo(() => {
    console.log(
      "[topListings] Recalculating with refreshTrigger:",
      refreshTrigger
    );
    console.log(
      "[topListings] allAvailableListings count:",
      allAvailableListings.length
    );

    // Get all listings that are currently pinned and sort by rank
    const pinnedListings = allAvailableListings
      .map((listing) => {
        const pinStatus = checkPinnedStatus(listing.id);
        console.log(
          "[topListings] Listing",
          listing.id,
          "pinStatus:",
          pinStatus
        );
        return {
          listing,
          pinStatus,
        };
      })
      .filter((item) => item.pinStatus.isPinned)
      .sort((a, b) => (a.pinStatus.rank || 0) - (b.pinStatus.rank || 0))
      .map((item) => item.listing);

    console.log(
      "[topListings] Final pinned listings count:",
      pinnedListings.length
    );
    return pinnedListings.slice(0, 3);
  }, [allAvailableListings, checkPinnedStatus, refreshTrigger]);

  const fetchRankings = useCallback(
    async (prefs: UserPreferences, userInput?: string) => {
      try {
        setIsLoading(true);
        setError(null);

        // First, try to get pinned listings to establish available listings
        const pinnedListings = await getPinnedListings();

        if (pinnedListings.length > 0) {
          // If we have pinned listings, include them in available listings
          setAllAvailableListings(pinnedListings);

          // Still fetch other matches from API for the bottom section
          try {
            const results = await AssistantAPI.getPersonalizedResults(
              prefs,
              userInput
            );

            // Combine all listings for available listings pool
            const allListings = [
              ...pinnedListings,
              ...(results.topListings || []),
              ...(results.otherMatches || []),
            ];

            // Remove duplicates based on listing ID
            const uniqueListings = allListings.filter(
              (listing, index, arr) =>
                arr.findIndex((l) => l.id === listing.id) === index
            );

            setAllAvailableListings(uniqueListings);

            // Filter other listings by user's cities and exclude pinned ones
            const pinnedIds = new Set(
              pinnedListings.map((listing) => listing.id)
            );
            const cityFilter = (listing: Listing) => {
              if (pinnedIds.has(listing.id)) return false; // Exclude pinned listings

              if (!userCities || userCities.length === 0) return true; // If no cities, don't filter

              const listingCity =
                typeof listing.address === "string"
                  ? listing.address
                  : listing.address?.city;

              // Check if listing matches any of the user's cities
              return userCities.some((city) => {
                return (
                  listingCity?.toLowerCase() === city.name?.toLowerCase() ||
                  listingCity
                    ?.toLowerCase()
                    .includes(
                      city.displayName?.toLowerCase().split(",")[0] || ""
                    )
                );
              });
            };

            const filteredOtherListings = [
              ...(results.topListings || []),
              ...(results.otherMatches || []),
            ].filter(cityFilter);

            setOtherListings(filteredOtherListings);
            setSearchMetadata(results.searchMetadata);
          } catch (apiError) {
            console.error("Error fetching other matches:", apiError);
            setOtherListings([]);
          }
        } else {
          // If no pinned listings, fall back to API results
          const results = await AssistantAPI.getPersonalizedResults(
            prefs,
            userInput
          );

          // Filter listings by user's cities
          const cityFilter = (listing: Listing) => {
            if (!userCities || userCities.length === 0) return true; // If no cities, don't filter

            const listingCity =
              typeof listing.address === "string"
                ? listing.address
                : listing.address?.city;

            // Check if listing matches any of the user's cities
            return userCities.some((city) => {
              return (
                listingCity?.toLowerCase() === city.name?.toLowerCase() ||
                listingCity
                  ?.toLowerCase()
                  .includes(city.displayName?.toLowerCase().split(",")[0] || "")
              );
            });
          };

          // Filter results by city
          const filteredTopListings = (results.topListings || []).filter(
            cityFilter
          );
          const filteredOtherListings = (results.otherMatches || []).filter(
            cityFilter
          );

          // Set all available listings for potential pinning
          setAllAvailableListings([
            ...filteredTopListings,
            ...filteredOtherListings,
          ]);
          setOtherListings(filteredOtherListings);
          setSearchMetadata(results.searchMetadata);
        }

        console.log("Fetched results:", {
          pinnedCount: pinnedListings.length,
          totalAvailable: allAvailableListings.length,
        });
      } catch (error) {
        console.error("Error fetching rankings:", error);
        setError(
          error instanceof Error ? error.message : "Failed to fetch listings"
        );

        // Show empty results on error instead of fake data
        setAllAvailableListings([]);
        setOtherListings([]);
      } finally {
        setIsLoading(false);
      }
    },
    [userCities, getPinnedListings, allAvailableListings.length]
  );

  useEffect(() => {
    const initializeData = async () => {
      // Wait for session to be loaded
      if (status === "loading") {
        console.log("Session still loading, waiting...");
        return;
      }

      if (status === "unauthenticated") {
        console.log("User not authenticated, redirecting...");
        router.push("/signin");
        return;
      }

      // Get preferences from localStorage or redirect to preferences page
      const storedPreferences = localStorage.getItem("assistantPreferences");
      if (!storedPreferences) {
        router.push("/assistant/preferences");
        return;
      }

      const parsedPreferences = JSON.parse(storedPreferences);
      setPreferences(parsedPreferences);

      // Fetch user's cities
      try {
        const cities = await CitiesAPI.getUserCities();
        setUserCities(cities);
        console.log("User cities:", cities);
      } catch (error) {
        console.error("Failed to fetch user cities:", error);
      }

      // Only fetch rankings after session is ready
      console.log("Session ready, fetching rankings...");
      fetchRankings(parsedPreferences);
    };

    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, status]); // Add status as dependency

  const handleRefinePreferences = () => {
    setIsPreferencesModalOpen(true);
  };

  const handlePreferencesUpdate = async (newPreferences: UserPreferences) => {
    setPreferences(newPreferences);
    localStorage.setItem(
      "assistantPreferences",
      JSON.stringify(newPreferences)
    );
    await fetchRankings(newPreferences);
  };

  // Removed handleSaveListing and handleToggleSave - using pinned functionality instead

  const handleGenerateNewTop3 = async () => {
    if (!preferences) return;

    try {
      setIsLoading(true);
      setError(null);

      // Fetch fresh results from API
      const results = await AssistantAPI.getPersonalizedResults(preferences);

      if (results.topListings && results.topListings.length > 0) {
        // Extract the top 3 listing IDs
        const top3Ids = results.topListings
          .slice(0, 3)
          .map((listing) => listing.id);

        // Replace all pinned listings with new top 3
        const success = await replaceAllPinnedListings(top3Ids);

        if (success) {
          // Update available listings to include the new top 3
          const newListings = results.topListings.slice(0, 3);
          const existingIds = new Set(allAvailableListings.map((l) => l.id));
          const uniqueNewListings = newListings.filter(
            (l) => !existingIds.has(l.id)
          );
          setAllAvailableListings((prev) => [...prev, ...uniqueNewListings]);

          // The topListings will automatically update via the useMemo
          toast.success("New top 3 generated successfully!");
        }
      }
    } catch (error) {
      console.error("Error generating new top 3:", error);
      setError("Failed to generate new top 3 listings");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnpinListing = async (listingId: string) => {
    try {
      const success = await unpinListing(listingId);
      if (success) {
        toast.success("", {
          description: "Listing unpinned successfully",
          style: {
            color: "orange",
          },
        });
        // The usePinnedListings hook handles the optimistic updates
        // No need to refresh the entire data
      }
    } catch (error) {
      console.error("Error unpinning listing:", error);
      toast.error("Failed to unpin listing");
    }
  };

  const handleReorderListing = async (
    listingId: string,
    direction: "up" | "down"
  ) => {
    try {
      // Get current pin status to find the rank
      const currentStatus = checkPinnedStatus(listingId);
      if (!currentStatus.isPinned || !currentStatus.rank) return;

      const currentRank = currentStatus.rank;
      const newRank = direction === "up" ? currentRank - 1 : currentRank + 1;

      // Check bounds (ranks are 1, 2, 3)
      if (newRank < 1 || newRank > 3) return;

      // Find the listing that currently has the target rank
      const targetListing = topListings.find((listing) => {
        const status = checkPinnedStatus(listing.id);
        return status.rank === newRank;
      });

      if (!targetListing) return;

      // Swap the ranks
      const listingRanks = [
        { listingId: listingId, rank: newRank },
        { listingId: targetListing.id, rank: currentRank },
      ];

      const success = await reorderPinnedListings(listingRanks);
      if (success) {
        // The usePinnedListings hook handles the optimistic updates
        // No need to refresh the entire data
      }
    } catch (error) {
      console.error("Error reordering listing:", error);
      toast.error("Failed to reorder listing");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingTips />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Unable to Load Listings
          </h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={() => preferences && fetchRankings(preferences)}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Main Content Area - Two Column Layout */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Left Column - Top 3 */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  Your Top 3 Pinned
                </h1>
                <p className="text-xs text-gray-500 mt-1">
                  {topListings.length > 0
                    ? `${topListings.length} pinned • Click to unpin or reorder`
                    : "No pinned listings yet"}
                  {searchMetadata && searchMetadata.totalFound > 0 && (
                    <span>
                      {" "}
                      • {searchMetadata.totalFound} total matches found
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateNewTop3}
                  disabled={isLoading}
                  className="text-orange-600 border-orange-600 hover:bg-orange-50"
                >
                  Generate New Top 3
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRefinePreferences}
                  className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
                >
                  <AdjustmentsHorizontalIcon className="w-4 h-4" />
                  Filter
                </Button>
              </div>
            </div>

            {/* Top 3 Listings - Compact Cards with Controls */}
            <div className="space-y-3">
              {topListings.length === 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-3">
                      <MapPinIconSolid className="h-6 w-6 text-blue-600" />
                    </div>
                    <h3 className="text-base font-semibold text-gray-900 mb-2">
                      No Pinned Listings Yet
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Pin up to 3 listings from the &quot;Other Potential
                      Matches&quot; below or use &quot;Generate New Top 3&quot;
                      to get started.
                    </p>
                  </div>
                </div>
              ) : (
                topListings.map((listing, index) => {
                  const pinStatus = checkPinnedStatus(listing.id);
                  const rank = pinStatus.rank || index + 1;

                  return (
                    <div
                      key={listing.id}
                      className="bg-white rounded-lg border border-gray-200 transition-colors"
                    >
                      {/* Pin Rank and Actions Header */}
                      <div className="flex items-center justify-between p-3 pb-2 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <MapPinIconSolid className="h-4 w-4 text-blue-600" />
                            <span className="text-sm font-medium text-blue-600">
                              #{rank}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500">Pinned</span>
                        </div>

                        <div className="flex items-center gap-1">
                          {/* Reorder Up Button */}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReorderListing(listing.id, "up");
                            }}
                            disabled={rank === 1}
                            aria-label="Move up"
                          >
                            <ChevronUpIcon className="h-3 w-3" />
                          </Button>

                          {/* Reorder Down Button */}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReorderListing(listing.id, "down");
                            }}
                            disabled={rank === 3}
                            aria-label="Move down"
                          >
                            <ChevronDownIcon className="h-3 w-3" />
                          </Button>

                          {/* Unpin Button */}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-red-500 hover:text-red-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnpinListing(listing.id);
                            }}
                            aria-label="Unpin listing"
                          >
                            <XMarkIcon className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      {/* Main Card Content */}
                      <div
                        className="p-4 pt-2 cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => setSelectedListing(listing)}
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-20 h-20 bg-gray-200 rounded-lg flex-shrink-0 overflow-hidden">
                            {listing.images?.[0] && (
                              <Image
                                src={listing.images[0]}
                                alt={listing.title}
                                width={80}
                                height={80}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between">
                              <h3 className="text-base font-semibold text-gray-900 truncate pr-2">
                                {listing.title}
                              </h3>
                              <span className="text-lg text-gray-900 whitespace-nowrap">
                                {listing.price}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 mt-1 truncate">
                              {typeof listing.address === "string"
                                ? listing.address
                                : listing.address?.city}
                            </p>
                            <div className="flex items-center gap-3 mt-2">
                              <span className="text-sm text-gray-500">
                                {listing.rooms} bed • {listing.bathrooms} bath
                              </span>
                              {listing.amenities?.length > 0 && (
                                <span className="text-sm text-gray-500">•</span>
                              )}
                              {listing.amenities
                                ?.slice(0, 2)
                                .map((amenity, idx) => (
                                  <span
                                    key={idx}
                                    className="text-sm text-gray-500"
                                  >
                                    {amenity}
                                  </span>
                                ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column - Chat Interface */}
          <div className="lg:pl-6">
            <ChatInterface
              preferences={
                preferences ? transformPreferencesToBackend(preferences) : null
              }
              onRefinePreferences={handleRefinePreferences}
            />
          </div>
        </div>

        {/* Other Potential Matches - Full Width Bottom Section */}
        <div className="border-t pt-6">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            Other Potential Matches
            <ChevronRightIcon className="w-5 h-5 text-gray-400" />
          </h2>

          {/* Horizontal Scrolling Grid */}
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4" style={{ width: "max-content" }}>
              {otherListings.map((listing) => (
                <div key={listing.id} className="w-80 flex-shrink-0">
                  <ListingCard listing={listing} mode="pin" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Preferences Modal */}
      {preferences && (
        <PreferencesModal
          isOpen={isPreferencesModalOpen}
          onClose={() => setIsPreferencesModalOpen(false)}
          currentPreferences={preferences}
          onUpdate={handlePreferencesUpdate}
        />
      )}

      {/* Listing Modal */}
      {selectedListing && (
        <ListingModal
          listing={selectedListing}
          isOpen={!!selectedListing}
          onClose={() => setSelectedListing(null)}
          isSaved={false}
          onSavedToggle={() => {}}
        />
      )}
    </div>
  );
}
