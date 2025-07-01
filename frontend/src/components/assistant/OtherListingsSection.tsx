/** @jsxImportSource react */
"use client";

import React from "react";
import { Listing } from "@/types";
import { ListingCard } from "@/components/explore/listings/ListingCard";
import { Button } from "@/components/ui/button";
import { ChevronRightIcon } from "@heroicons/react/24/outline";

interface OtherListingsSectionProps {
  otherListings: Listing[];
  onSelectListing: (listing: Listing) => void;
  onChatStart: () => void;
  checkPinnedStatus: (listingId: string) => { isPinned: boolean; rank?: number };
}

export const OtherListingsSection: React.FC<OtherListingsSectionProps> = ({
  otherListings,
  onSelectListing,
  onChatStart,
  checkPinnedStatus,
}) => {
  const hasListings = otherListings.length > 0;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Other Potential Matches
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            {hasListings
              ? `${otherListings.length} additional matches • Click to view details`
              : "No additional matches found"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onChatStart}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
        >
          Ask Claude
          <ChevronRightIcon className="w-4 h-4" />
        </Button>
      </div>

      {!hasListings ? (
        <EmptyOtherListings />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {otherListings.map((listing) => (
            <div key={listing.id} onClick={() => onSelectListing(listing)}>
              <ListingCard
                listing={listing}
                mode="pin"
                showPinButton={!checkPinnedStatus(listing.id).isPinned}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const EmptyOtherListings: React.FC = () => (
  <div className="text-center py-8">
    <div className="text-gray-400 mb-3">
      <svg
        className="w-12 h-12 mx-auto"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1}
          d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
        />
      </svg>
    </div>
    <h3 className="text-base font-medium text-gray-900 mb-2">
      No Additional Matches
    </h3>
    <p className="text-sm text-gray-600 mb-4">
      Try adjusting your preferences or use the chat to refine your search
      criteria.
    </p>
  </div>
);