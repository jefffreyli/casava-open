/** @jsxImportSource react */
"use client";

import React, { useState } from "react";
import { PreferencesModal, UserPreferences } from "@/components/assistant/PreferencesModal";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import { PinnedListingsSection } from "@/components/assistant/PinnedListingsSection";
import { OtherListingsSection } from "@/components/assistant/OtherListingsSection";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { useAssistantResults } from "@/hooks/useAssistantResults";

export default function AssistantResultsPage() {
  const {
    isLoading,
    topListings,
    otherListings,
    preferences,
    searchMetadata,
    error,
    selectedListing,
    setSelectedListing,
    handlePreferencesUpdate,
    handleGenerateNewTop3,
    handleUnpinListing,
    handleReorderListing,
    checkPinnedStatus,
  } = useAssistantResults();

  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);

  const handleChatStart = () => {
    // TODO: Implement chat modal
    console.log("Chat feature coming soon!");
  };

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
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Your Personalized Results
          </h1>
          <p className="text-gray-600 mt-1">
            AI-ranked listings based on your preferences
          </p>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {/* Top 3 Pinned Listings Section */}
          <PinnedListingsSection
            topListings={topListings}
            searchMetadata={searchMetadata}
            isLoading={isLoading}
            onGenerateNewTop3={handleGenerateNewTop3}
            onRefinePreferences={handleOpenPreferencesModal}
            onUnpinListing={handleUnpinListing}
            onReorderListing={handleReorderListing}
            onSelectListing={setSelectedListing}
            checkPinnedStatus={checkPinnedStatus}
          />

          {/* Other Listings Section */}
          <OtherListingsSection
            otherListings={otherListings}
            onSelectListing={setSelectedListing}
            onChatStart={handleChatStart}
            checkPinnedStatus={checkPinnedStatus}
          />
        </div>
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
        <PreferencesModal
          isOpen={isPreferencesModalOpen}
          onClose={handleClosePreferencesModal}
          onUpdate={handlePreferencesSubmit}
          currentPreferences={preferences}
        />
      )}

    </div>
  );
}