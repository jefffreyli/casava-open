import React, { useState } from "react";
import { ListingCard } from "./ListingCard";
import { Listing } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/ui/refresh-button";

interface ListingsGridProps {
  listings: Listing[];
  isLoading: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  hasMore: boolean;
}

export function ListingsGrid({
  listings,
  isLoading = false,
  onRefresh,
  onLoadMore,
  hasMore,
}: ListingsGridProps) {
  const [sortBy, setSortBy] = useState<string>("newest");

  // Client-side sorting after all pages are loaded/aggregated.
  const sortedListings = [...listings].sort((a, b) => {
    switch (sortBy) {
      case "price-low":
        return (
          (typeof a.price === "number" ? a.price : Infinity) -
          (typeof b.price === "number" ? b.price : Infinity)
        );
      case "price-high":
        return (
          (typeof b.price === "number" ? b.price : -Infinity) -
          (typeof a.price === "number" ? a.price : -Infinity)
        );
      case "newest":
      default:
        // Ensure postTime is valid before creating Date objects
        const dateA = a.postTime ? new Date(a.postTime).getTime() : 0;
        const dateB = b.postTime ? new Date(b.postTime).getTime() : 0;
        return dateB - dateA;
    }
  });

  if (listings.length === 0 && !isLoading) {
    // Only show "No listings" if not actively loading more
    return (
      <div className="w-full bg-white rounded-lg border border-dashed border-primary/30 p-8 text-center">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <span className="text-xl">🏠</span>
          </div>
          <h3 className="text-xl font-bold mb-2 text-primary">
            No listings match your filters
          </h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-4">
            Try adjusting your filters to see more results, or check back later.
          </p>
          {/* The general Refresh button might be less relevant here if no results */}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-white py-2 px-4 rounded-lg border mb-4">
        <div className="bg-primary/5 rounded-md px-3 py-1.5">
          <p className="text-primary font-medium">
            Showing {listings.length}{" "}
            {listings.length === 1 ? "listing" : "listings"}
            {/* Optionally show total count if available from useListings and passed here */}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* General refresh button might be moved to ExplorePage header */}
          {/* <RefreshButton onClick={onRefresh} isLoading={isGeneralLoading} /> */}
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 relative">
        {sortedListings.map((listing, index) => {
          let position: "left" | "middle" | "right" = "middle";
          position =
            index % 3 === 0 ? "left" : index % 3 === 2 ? "right" : "middle";
          return (
            <ListingCard
              key={listing.id || `listing-${index}`} // Use a fallback key if id can be missing
              listing={listing}
              position={position}
            />
          );
        })}
      </div>

      {hasMore && (
        <div className="flex justify-center pt-4 pb-8">
          <Button
            variant="default"
            className="px-8 py-2"
            onClick={onLoadMore}
            disabled={isLoading} // isLoading here refers to isLoadingMore
          >
            {isLoading ? "Loading..." : "Load More Listings"}
          </Button>
        </div>
      )}
    </div>
  );
}
