/** @jsxImportSource react */
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Listing, ListingIntent, ListingSource } from "@/types";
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

// Mock listing data for testing
const MOCK_LISTINGS: Listing[] = [
  {
    id: "1",
    feedId: "mock-feed-1",
    title: "Cozy Studio in Capitol Hill",
    description:
      "Beautiful studio apartment in the heart of Capitol Hill. Walking distance to restaurants, bars, and public transit. Perfect for young professionals.",
    address: {
      street: "1234 Pine St",
      city: "Seattle",
      state: "WA",
      postalCode: 98122,
      country: "USA",
    },
    price: "$1800",
    availableFrom: "2024-01-15",
    availableTo: "2024-12-31",
    postTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    rooms: 1,
    bathrooms: 1,
    amenities: ["WiFi", "Laundry", "Parking"],
    images: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&h=600&fit=crop",
    ],
    parking: true,
    utilitiesIncluded: true,
    postUrl: "https://seattle.craigslist.org/mock1",
    intent: ListingIntent.OFFERING,
    source: ListingSource.CRAIGSLIST,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "2",
    feedId: "mock-feed-2",
    title: "Modern 1BR Near Amazon",
    description:
      "Spacious one-bedroom with in-unit laundry and gym access. Short walk to Amazon campus and South Lake Union transit.",
    address: {
      street: "567 Westlake Ave",
      city: "Seattle",
      state: "WA",
      postalCode: 98109,
      country: "USA",
    },
    price: "$2400",
    availableFrom: "2024-02-01",
    availableTo: "2024-07-31",
    postTime: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    rooms: 1,
    bathrooms: 1,
    amenities: ["Gym", "Laundry", "Balcony", "WiFi"],
    images: [
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&h=600&fit=crop",
    ],
    parking: "Street parking",
    utilitiesIncluded: false,
    postUrl: "https://facebook.com/mock2",
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "3",
    feedId: "mock-feed-3",
    title: "Shared House in Fremont",
    description:
      "Looking for a roommate to share a beautiful house in Fremont. Private room with shared kitchen and living areas. Dog-friendly!",
    address: {
      street: "890 N 36th St",
      city: "Seattle",
      state: "WA",
      postalCode: 98103,
      country: "USA",
    },
    price: "$1200",
    availableFrom: "2024-01-01",
    availableTo: "2024-12-31",
    postTime: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    rooms: 1,
    bathrooms: 1,
    amenities: ["Pet Friendly", "Garden", "Parking", "WiFi"],
    images: [
      "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&h=600&fit=crop",
    ],
    parking: true,
    utilitiesIncluded: true,
    genderPreference: "Any",
    postUrl: "https://facebook.com/mock3",
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "4",
    feedId: "mock-feed-4",
    title: "Luxury Condo in Belltown",
    description:
      "High-rise condo with stunning city views. Walking distance to Pike Place Market and waterfront.",
    address: {
      street: "2121 2nd Ave",
      city: "Seattle",
      state: "WA",
      postalCode: 98121,
      country: "USA",
    },
    price: "$3200",
    availableFrom: "2024-03-01",
    availableTo: "2024-08-31",
    postTime: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    rooms: 2,
    bathrooms: 2,
    amenities: ["Gym", "Concierge", "Rooftop", "WiFi"],
    images: [
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&h=600&fit=crop",
    ],
    parking: "Valet",
    utilitiesIncluded: false,
    postUrl: "https://seattle.craigslist.org/mock4",
    intent: ListingIntent.OFFERING,
    source: ListingSource.CRAIGSLIST,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "5",
    feedId: "mock-feed-5",
    title: "Charming Apartment in Queen Anne",
    description:
      "Quiet street, great natural light, close to Seattle Center and transportation.",
    address: {
      street: "456 Queen Anne Ave",
      city: "Seattle",
      state: "WA",
      postalCode: 98109,
      country: "USA",
    },
    price: "$2000",
    availableFrom: "2024-02-15",
    availableTo: "2024-09-15",
    postTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    rooms: 1,
    bathrooms: 1,
    amenities: ["Natural Light", "Quiet", "Transit", "WiFi"],
    images: [
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&h=600&fit=crop",
    ],
    parking: false,
    utilitiesIncluded: true,
    postUrl: "https://facebook.com/mock5",
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export default function AssistantResultsPage() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [topListings, setTopListings] = useState<Listing[]>([]);
  const [otherListings, setOtherListings] = useState<Listing[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [searchMetadata, setSearchMetadata] = useState<{
    totalFound: number;
    searchQuery: string;
    appliedFilters: unknown;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  const [savedListingIds, setSavedListingIds] = useState<string[]>([]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  useEffect(() => {
    // Get preferences from localStorage or redirect to preferences page
    const storedPreferences = localStorage.getItem("assistantPreferences");
    if (!storedPreferences) {
      router.push("/assistant/preferences");
      return;
    }

    const parsedPreferences = JSON.parse(storedPreferences);
    setPreferences(parsedPreferences);

    // Fetch rankings from API
    fetchRankings(parsedPreferences);
  }, [router]);

  const fetchRankings = async (prefs: UserPreferences, userInput?: string) => {
    try {
      setIsLoading(true);
      setError(null);

      // Call the real API
      const results = await AssistantAPI.getPersonalizedResults(
        prefs,
        userInput
      );

      // Ensure we always have 3 top listings
      let finalTopListings = results.topListings || [];
      if (finalTopListings.length < 3) {
        const additionalNeeded = 3 - finalTopListings.length;
        const additionalListings = [...MOCK_LISTINGS]
          .sort(() => Math.random() - 0.5)
          .slice(0, additionalNeeded);
        finalTopListings = [...finalTopListings, ...additionalListings];
      }

      setTopListings(finalTopListings.slice(0, 3));
      setOtherListings(results.otherMatches || []);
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

      // Fallback to mock data on error
      const shuffledListings = [...MOCK_LISTINGS].sort(
        () => Math.random() - 0.5
      );
      setTopListings(shuffledListings.slice(0, 3));
      setOtherListings(shuffledListings.slice(3));
    } finally {
      setIsLoading(false);
    }
  };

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
