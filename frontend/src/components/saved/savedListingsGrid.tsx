import React, { useState } from "react";
import { Listing } from "@/types";
import { SavedListingCard } from "./savedListingCard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/ui/refresh-button";

// Loading dots animation component
const LoadingDots = () => (
  <div className="flex justify-center items-center py-4">
    <div className="flex space-x-1">
      <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
      <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
      <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
    </div>
  </div>
);

// Empty state component
const EmptyState = () => (
  <div className="text-center py-12">
    <h3 className="text-lg font-semibold text-gray-900 mb-2">
      No Saved Listings
    </h3>
    <p className="text-gray-600">
      You haven&apos;t saved any listings yet. Browse the explore page to find
      your perfect match!
    </p>
  </div>
);

interface SavedListingsGridProps {
  listings: Listing[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function SavedListingsGrid({
  listings,
  isLoading,
  onRefresh,
}: SavedListingsGridProps) {
  const [sortBy, setSortBy] = useState<string>("newest");

  // Sort listings based on selected option
  const sortedListings = React.useMemo(() => {
    const sorted = [...listings];
    switch (sortBy) {
      case "newest":
        return sorted.sort(
          (a, b) =>
            new Date(b.postTime).getTime() - new Date(a.postTime).getTime()
        );
      case "price-low":
        return sorted.sort((a, b) => {
          const aPrice = parseFloat(a.price.replace(/[^0-9.-]+/g, "")) || 0;
          const bPrice = parseFloat(b.price.replace(/[^0-9.-]+/g, "")) || 0;
          return aPrice - bPrice;
        });
      case "price-high":
        return sorted.sort((a, b) => {
          const aPrice = parseFloat(a.price.replace(/[^0-9.-]+/g, "")) || 0;
          const bPrice = parseFloat(b.price.replace(/[^0-9.-]+/g, "")) || 0;
          return bPrice - aPrice;
        });
      default:
        return sorted;
    }
  }, [listings, sortBy]);

  if (isLoading) {
    return <LoadingDots />;
  }

  if (listings.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-white py-2 px-4 rounded-lg border mb-4">
        <div className="bg-primary/5 rounded-md px-3 py-1.5">
          <p className="text-primary font-medium">
            {listings.length} {listings.length === 1 ? "listing" : "listings"}{" "}
            saved
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-600">Sort by:</span>
          <Select
            defaultValue={sortBy}
            value={sortBy}
            onValueChange={(value) => setSortBy(value)}
          >
            <SelectTrigger className="w-40 bg-white border-gray-200 h-9">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="price-low">Price Low-High</SelectItem>
              <SelectItem value="price-high">Price High-Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {sortedListings.map((listing, index) => {
          let position: "left" | "middle" | "right" = "middle";
          position =
            index % 3 === 0 ? "left" : index % 3 === 2 ? "right" : "middle";
          return (
            <SavedListingCard
              key={listing.id}
              listing={listing}
              position={position}
              onUnsave={onRefresh}
            />
          );
        })}
      </div>
    </div>
  );
}
