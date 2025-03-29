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
import { Button } from "@/components/ui/button";

interface ListingsGridProps {
  listings: Listing[];
  isLoading?: boolean;
}

export function ListingsGrid({
  listings,
  isLoading = false,
}: ListingsGridProps) {
  if (isLoading) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-12 px-4">
        <div className="h-10 w-10 rounded-full border-2 border-t-primary border-r-primary border-b-primary-light border-l-primary-light animate-spin mb-4"></div>
        <p className="text-lg font-medium text-primary">
          Finding perfect matches...
        </p>
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="w-full bg-white rounded-lg border border-dashed border-primary/30 p-8 text-center">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <span className="text-xl">🏠</span>
          </div>
          <h3 className="text-xl font-bold mb-2 text-primary">
            No listings found
          </h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-4">
            Try adjusting your filters to see more results, or check back later
            for new listings.
          </p>
          <Button variant="outline">Reset Filters</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-white py-2 px-4 rounded-lg bordermb-4">
        <div className="bg-primary/5 rounded-md px-3 py-1.5">
          <p className="text-primary font-medium">
            {listings.length} {listings.length === 1 ? "listing" : "listings"}{" "}
            found
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-600">Sort by:</span>
          <Select defaultValue="newest">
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
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>

      <div className="flex justify-center pt-4 pb-8">
        <Button variant="default" className="px-8 py-2">
          Load More
        </Button>
      </div>
    </div>
  );
}
