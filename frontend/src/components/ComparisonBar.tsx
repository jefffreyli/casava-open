"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import useComparisonStore from "@/hooks/useComparisonStore";
import { formatCurrency } from "@/lib/utils";
import { Listing, ListingSource } from "@/types";

export interface ComparisonBarProps {
  onCompare: () => void;
}

/**
 * ComparisonBar component displays a fixed bar at the bottom of the screen
 * showing selected listings for comparison.
 */
export function ComparisonBar({ onCompare }: ComparisonBarProps) {
  const { selectedListings, remove, clear, count } = useComparisonStore();
  const [mounted, setMounted] = useState(false);

  // Only run on client-side
  useEffect(() => {
    setMounted(true);
  }, []);

  // Don't render anything on server-side
  if (!mounted) return null;
  
  // Don't render if no listings selected
  if (count === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-50 transition-all duration-300">
      <div className="container max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="mr-4">
              <h3 className="text-sm font-bold text-primary leading-[1.2]">
                Compare Listings
              </h3>
              <p className="text-xs text-gray-500 leading-[1.4]">
                {count} of 3 selected
              </p>
            </div>

            <div className="flex space-x-2">
              {selectedListings.map((listing) => (
                <ListingPreviewChip
                  key={listing.id}
                  listing={listing}
                  onRemove={() => remove(listing.id)}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={clear}
              className="text-xs"
            >
              Clear All
            </Button>

            <Button
              onClick={onCompare}
              size="sm"
              disabled={count < 2}
              className="text-xs bg-primary"
            >
              Compare Now <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}


interface ListingPreviewChipProps {
  listing: Listing;
  onRemove: () => void;
}

/**
 * ListingPreviewChip component displays a compact preview of a listing
 * with its thumbnail, price, and source information.
 */
function ListingPreviewChip({ listing, onRemove }: ListingPreviewChipProps) {
  const priceDisplay =
    typeof listing.price === "number"
      ? formatCurrency(listing.price)
      : listing.price;

  const isFromCraigslist = listing.source === ListingSource.CRAIGSLIST;
  const sourceBadgeColor = isFromCraigslist
    ? "bg-purple-100 text-purple-700 border-purple-300"
    : "bg-blue-100 text-blue-700 border-blue-300";

  return (
    <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg p-2 max-w-xs overflow-hidden">
      <div className="h-10 w-10 bg-gray-100 rounded overflow-hidden flex-shrink-0 mr-2">
        {Array.isArray(listing.image_url) && listing.image_url.length > 0 ? (
          <Image
            src={listing.image_url[0]}
            alt={listing.property_type}
            width={40}
            height={40}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center">
            <span className="text-gray-400 text-xs">No img</span>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center">
          <span
            className={`text-xs px-1 py-0.5 rounded ${sourceBadgeColor} mr-1`}
          >
            {isFromCraigslist ? "CL" : "FB"}
          </span>
          <p className="text-xs font-bold text-primary truncate leading-[1.2]">
            {priceDisplay}
          </p>
        </div>
        <p className="text-xs text-gray-600 truncate leading-[1.4]">
          {listing.title || listing.property_type}
        </p>
      </div>

      <button
        onClick={onRemove}
        className="ml-1 text-gray-400 hover:text-red-500 flex-shrink-0"
        aria-label="Remove from comparison"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export default ComparisonBar;
