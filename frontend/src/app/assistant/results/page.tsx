/** @jsxImportSource react */
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { RefinePreferencesModal } from "@/components/assistant/RefinePreferencesModal";
import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import { ChatInterface } from "@/components/assistant/ChatInterface";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { useAssistantResults } from "@/hooks/useAssistantResults";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AdjustmentsHorizontalIcon,
  SparklesIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import { ListingCard } from "@/components/assistant/ListingCard";
import { Listing } from "@/types";

export default function AssistantResultsPage() {
  const router = useRouter();
  const { status } = useSession();
  const { getPinnedListings } = usePinnedListings();

  const [pinnedListings, setPinnedListings] = useState<Listing[]>([]);
  const [isLoadingPinned, setIsLoadingPinned] = useState(true);

  // Check for preferences on page load and redirect if missing
  useEffect(() => {
    if (status === "loading") return;

    if (status === "unauthenticated") {
      router.push("/signin");
      return;
    }

    const storedPreferences = localStorage.getItem("assistantPreferences");
    if (!storedPreferences) {
      router.push("/assistant/preferences");
      return;
    }
  }, [status, router]);

  const {
    isLoading,
    otherListings,
    preferences,
    error,
    selectedListing,
    setSelectedListing,
    handlePreferencesUpdate,
    handleGenerateNewTop3,
    handleUnpinListing,
  } = useAssistantResults();

  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);

  // Load pinned listings
  useEffect(() => {
    const loadPinnedListings = async () => {
      try {
        const pinned = await getPinnedListings();
        setPinnedListings(pinned);
      } catch (error) {
        console.error("Failed to load pinned listings:", error);
      } finally {
        setIsLoadingPinned(false);
      }
    };

    if (status === "authenticated") {
      loadPinnedListings();
    }
  }, [status, getPinnedListings]);

  const handleOpenPreferencesModal = () => {
    setIsPreferencesModalOpen(true);
  };

  const handleClosePreferencesModal = () => {
    setIsPreferencesModalOpen(false);
  };

  const handlePreferencesSubmit = async (newPreferences: UserPreferences) => {
    await handlePreferencesUpdate(newPreferences);
    setIsPreferencesModalOpen(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingTips />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Something went wrong
          </h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="container mx-auto max-w-7xl flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Your Personalized Results
            </h1>
            <p className="text-gray-600 mt-1">
              AI-ranked listings based on your preferences
            </p>
          </div>
          <Button
            onClick={handleOpenPreferencesModal}
            variant="outline"
            className="flex items-center gap-2"
          >
            <AdjustmentsHorizontalIcon className="h-4 w-4" />
            Refine Preferences
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto max-w-7xl px-4 py-6">
        {/* Top Section - Pinned & Chat */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Left Sidebar - Pinned Listings */}
          <div className="lg:col-span-1">
            <Card className="h-[600px] flex flex-col shadow-none border border-gray-200">
              <div className="p-4 border-b">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPinIcon className="h-5 w-5 text-orange-500" />
                    <h2 className="font-semibold">Pinned Listings</h2>
                    {pinnedListings.length > 0 && (
                      <Badge variant="secondary">{pinnedListings.length}</Badge>
                    )}
                  </div>
                  <Button
                    onClick={handleGenerateNewTop3}
                    size="sm"
                    variant="ghost"
                    className="text-orange-600 hover:text-orange-700"
                  >
                    <SparklesIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-4 space-y-4">
                {isLoadingPinned ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                  </div>
                ) : pinnedListings.length > 0 ? (
                  pinnedListings.map((listing: Listing, index) => (
                    <div key={listing.id} className="relative">
                      <div className="absolute -left-2 -top-2 w-6 h-6 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-medium z-10">
                        {index + 1}
                      </div>
                      <ListingCard
                        listing={listing}
                        onClick={() => setSelectedListing(listing)}
                        onUnpin={() => handleUnpinListing(listing.id)}
                        isPinned={true}
                        rank={index + 1}
                        compact={true}
                      />
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <MapPinIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No pinned listings yet</p>
                    <p className="text-sm mt-1">
                      Pin listings from the chat to see them here
                    </p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right Side - Chat Interface */}
          <div className="lg:col-span-2">
            <ChatInterface
              preferences={preferences}
              onRefinePreferences={handleOpenPreferencesModal}
              onSaveListing={(listing) => {
                // Handle pinning logic here
                console.log("Pin listing:", listing);
              }}
              savedListingIds={pinnedListings.map((l: Listing) => l.id)}
            />
          </div>
        </div>

        {/* Bottom Section - Suggested Listings */}
        {otherListings.length > 0 && (
          <Card className="p-6 shadow-none border border-gray-200">
            <div className="mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                More Suggestions
              </h3>
              <p className="text-sm text-gray-600">
                Other listings that match your preferences
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {otherListings.slice(0, 8).map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  onClick={() => setSelectedListing(listing)}
                  compact={true}
                />
              ))}
            </div>
            {otherListings.length > 8 && (
              <div className="mt-6 text-center">
                <Button variant="outline">
                  View All {otherListings.length} Suggestions
                </Button>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Modals */}
      {selectedListing && (
        <ListingModal
          listing={selectedListing}
          isOpen={!!selectedListing}
          onClose={() => setSelectedListing(null)}
          mode="pin"
        />
      )}

      {preferences && (
        <RefinePreferencesModal
          isOpen={isPreferencesModalOpen}
          onClose={handleClosePreferencesModal}
          onUpdate={handlePreferencesSubmit}
          currentPreferences={preferences}
        />
      )}
    </div>
  );
}
