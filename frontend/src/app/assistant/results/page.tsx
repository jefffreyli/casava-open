/** @jsxImportSource react */
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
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
} from "@heroicons/react/24/outline";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { AssistantAPI } from "@/lib/assistant-api";
import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { CitiesAPI, City } from "@/lib/cities-api";

export default function AssistantResultsPage() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [topListings, setTopListings] = useState<Listing[]>([]);
  const [otherListings, setOtherListings] = useState<Listing[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [userCities, setUserCities] = useState<City[]>([]);
  const [searchMetadata, setSearchMetadata] = useState<{
    totalFound: number;
    searchQuery: string;
    appliedFilters: unknown;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  const [savedListingIds, setSavedListingIds] = useState<string[]>([]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  const fetchRankings = useCallback(
    async (prefs: UserPreferences, userInput?: string) => {
      try {
        setIsLoading(true);
        setError(null);

        // Call the real API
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

        // Use only real listings from the database
        setTopListings(filteredTopListings.slice(0, 3));
        setOtherListings(filteredOtherListings);
        setSearchMetadata(results.searchMetadata);

        console.log("Fetched personalized results:", {
          topCount: results.topListings.length,
          otherCount: results.otherMatches.length,
          totalFound: results.searchMetadata.totalFound,
        });
      } catch (error) {
        console.error("Error fetching rankings:", error);
        setError(
          error instanceof Error ? error.message : "Failed to fetch listings"
        );

        // Show empty results on error instead of fake data
        setTopListings([]);
        setOtherListings([]);
      } finally {
        setIsLoading(false);
      }
    },
    [userCities]
  );

  useEffect(() => {
    const initializeData = async () => {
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

      // Fetch rankings from API
      fetchRankings(parsedPreferences);
    };

    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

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

  const handleSaveListing = async (listing: Listing) => {
    try {
      // TODO: Replace with actual save API call
      const isCurrentlySaved = savedListingIds.includes(listing.id);

      if (isCurrentlySaved) {
        // Remove from saved
        setSavedListingIds((prev) => prev.filter((id) => id !== listing.id));
        console.log("Removed listing from saved:", listing.title);
      } else {
        // Add to saved
        setSavedListingIds((prev) => [...prev, listing.id]);
        console.log("Saved listing:", listing.title);
      }
    } catch (error) {
      console.error("Failed to save/unsave listing:", error);
    }
  };

  const handleToggleSave = () => {
    if (selectedListing) {
      handleSaveListing(selectedListing);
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
                  Your Top 3
                </h1>
                {searchMetadata && (
                  <p className="text-xs text-gray-500 mt-1">
                    {searchMetadata.totalFound} matches found
                  </p>
                )}
              </div>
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

            {/* Top 3 Listings - Compact Cards */}
            <div className="space-y-3">
              {topListings.map((listing) => (
                <div
                  key={listing.id}
                  className="bg-white rounded-lg p-4 border border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors"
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
                        {listing.amenities?.slice(0, 2).map((amenity, idx) => (
                          <span key={idx} className="text-sm text-gray-500">
                            {amenity}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column - Chat Interface */}
          <div className="lg:pl-6">
            <ChatInterface
              preferences={
                preferences ? transformPreferencesToBackend(preferences) : null
              }
              onRefinePreferences={handleRefinePreferences}
              onSaveListing={handleSaveListing}
              savedListingIds={savedListingIds}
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
                  <ListingCard listing={listing} />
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
          onSavedToggle={handleToggleSave}
          isSaved={savedListingIds.includes(selectedListing.id)}
        />
      )}
    </div>
  );
}
