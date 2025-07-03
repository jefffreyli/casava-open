/** @jsxImportSource react */
"use client";

import React from "react";
import Image from "next/image";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  AdjustmentsHorizontalIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { MapPinIcon as MapPinIconSolid } from "@heroicons/react/24/solid";
import { SearchMetadata } from "@/types/listing";

interface PinnedListingsSectionProps {
  topListings: Listing[];
  searchMetadata: SearchMetadata | null;
  isLoading: boolean;
  onGenerateNewTop3: () => void;
  onRefinePreferences: () => void;
  onUnpinListing: (listingId: string) => void;
  onReorderListing: (listingId: string, direction: "up" | "down") => void;
  onSelectListing: (listing: Listing) => void;
  checkPinnedStatus: (listingId: string) => {
    isPinned: boolean;
    rank?: number;
  };
}

export const PinnedListingsSection: React.FC<PinnedListingsSectionProps> = ({
  topListings,
  searchMetadata,
  isLoading,
  onGenerateNewTop3,
  onRefinePreferences,
  onUnpinListing,
  onReorderListing,
  onSelectListing,
  checkPinnedStatus,
}) => {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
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
              <span> • {searchMetadata.totalFound} total matches found</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onGenerateNewTop3}
            disabled={isLoading}
            className="text-primary border-primary hover:bg-primary-light"
          >
            Generate New Top 3
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefinePreferences}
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
          <EmptyPinnedListings />
        ) : (
          topListings.map((listing, index) => {
            const pinStatus = checkPinnedStatus(listing.id);
            const rank = pinStatus.rank || index + 1;

            return (
              <PinnedListingCard
                key={listing.id}
                listing={listing}
                rank={rank}
                onUnpin={() => onUnpinListing(listing.id)}
                onReorderUp={() => onReorderListing(listing.id, "up")}
                onReorderDown={() => onReorderListing(listing.id, "down")}
                onSelect={() => onSelectListing(listing)}
                canMoveUp={rank > 1}
                canMoveDown={rank < topListings.length}
              />
            );
          })
        )}
      </div>
    </div>
  );
};

const EmptyPinnedListings: React.FC = () => (
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="flex flex-col items-center">
      <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-3">
        <MapPinIconSolid className="h-6 w-6 text-blue-600" />
      </div>
      <h3 className="text-base font-semibold text-gray-900 mb-2">
        No Pinned Listings Yet
      </h3>
      <p className="text-sm text-gray-600 mb-4">
        Pin up to 3 listings from the &quot;Other Potential Matches&quot; below
        or use &quot;Generate New Top 3&quot; to get started.
      </p>
    </div>
  </div>
);

interface PinnedListingCardProps {
  listing: Listing;
  rank: number;
  onUnpin: () => void;
  onReorderUp: () => void;
  onReorderDown: () => void;
  onSelect: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

const PinnedListingCard: React.FC<PinnedListingCardProps> = ({
  listing,
  rank,
  onUnpin,
  onReorderUp,
  onReorderDown,
  onSelect,
  canMoveUp,
  canMoveDown,
}) => {
  return (
    <div className="bg-white rounded-lg border border-gray-200 transition-colors">
      {/* Pin Rank and Actions Header */}
      <div className="flex items-center justify-between p-3 pb-2 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <MapPinIconSolid className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-medium text-blue-600">#{rank}</span>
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
              onReorderUp();
            }}
            disabled={!canMoveUp}
            title="Move up"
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
              onReorderDown();
            }}
            disabled={!canMoveDown}
            title="Move down"
          >
            <ChevronDownIcon className="h-3 w-3" />
          </Button>

          {/* Unpin Button */}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-red-600 hover:bg-red-50"
            onClick={(e) => {
              e.stopPropagation();
              onUnpin();
            }}
            title="Unpin listing"
          >
            <XMarkIcon className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Listing Content */}
      <div
        className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={onSelect}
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
            <p className="text-sm text-gray-600 mt-1 line-clamp-2">
              {typeof listing.address === "string"
                ? listing.address
                : `${listing.address?.street || ""} ${
                    listing.address?.city || ""
                  }, ${listing.address?.state || ""}`.trim() ||
                  "Address not available"}
            </p>
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
              {listing.rooms && <span>{listing.rooms} bed</span>}
              {listing.bathrooms && <span>{listing.bathrooms} bath</span>}
              <span>
                Available:{" "}
                {listing.availableFrom
                  ? new Date(listing.availableFrom).toLocaleDateString()
                  : "Now"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
