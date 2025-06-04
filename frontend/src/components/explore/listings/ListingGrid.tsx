// frontend/src/components/explore/listings/ListingGrid.tsx
import React from "react";
import { ListingCard } from "./ListingCard";
import { Listing } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

interface ListingsGridProps {
  listings: Listing[];
  isLoading: boolean; // Indicates if parent is loading more items for THIS grid
  hasMore: boolean; // Prop from parent, though primarily used by parent for intersection observer
  sortBy: string;
  onSortByChange: (newSortValue: string) => void;
}

export function ListingsGrid({
  listings,
  isLoading = false, // Default to false
  hasMore,
  sortBy,
  onSortByChange,
}: ListingsGridProps) {
  // Listings are now assumed to be pre-sorted by the server via useListings hook

  if (listings.length === 0 && !isLoading) {
    // This message is shown if, after all server fetching and client filtering,
    // the final list passed to this grid is empty.
    return (
      <div className="w-full bg-white rounded-lg border border-dashed border-primary/30 p-8 text-center">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <span className="text-xl">🏠</span>
          </div>
          <h3 className="text-xl font-bold mb-2 text-primary">
            No listings to display
          </h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-4">
            Adjust your filters or check if the selected feed has listings.
          </p>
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
            {/* If parent passes totalCount for current filter set, it could be displayed here */}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-600">Sort by:</span>
          <Select value={sortBy} onValueChange={onSortByChange}>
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
        {listings.map((listing, index) => {
          let position: "left" | "middle" | "right" = "middle";
          // Ensure listings.length is greater than 0 before modulo, though map handles empty.
          if (listings.length > 0) {
            position =
              index % 3 === 0 ? "left" : index % 3 === 1 ? "middle" : "right";
          }
          return (
            <ListingCard
              key={listing.id || `listing-placeholder-${index}`} // Fallback key, though listing.id should be reliable
              listing={listing}
              position={position}
            />
          );
        })}
      </div>

      {/* This component itself doesn't show a "loading more" spinner for the whole grid when items are already present.
          That's handled by the parent's IntersectionObserver logic and the isLoadingMore spinner there.
          However, if isLoading is true (meaning parent is fetching more) and we have listings,
          it implies more are coming. We don't typically show a big spinner over existing items.
          The parent `ExplorePage` has the `isLoadingMore` spinner for this.
      */}
      {isLoading &&
        listings.length === 0 && ( // Show loading dots only if no listings are displayed yet and it's loading.
          <div className="col-span-full py-4">
            <LoadingDots />
          </div>
        )}
    </div>
  );
}
