import React from "react";
import { Listing } from "@/types";
import { ListingCard } from "./ListingCard";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline";

interface ListingCarouselProps {
  listings: Listing[];
  title?: string;
  compact?: boolean;
  onSaveListing?: (listing: Listing) => void;
  onViewListing?: (listing: Listing) => void;
  savedListingIds?: string[];
}

export function ListingCarousel({
  listings,
  title = "Recommended Listings",
  compact = true,
  onSaveListing,
  onViewListing,
  savedListingIds = [],
}: ListingCarouselProps) {
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollBy({ left: -200, behavior: "smooth" });
    }
  };

  const scrollRight = () => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollBy({ left: 200, behavior: "smooth" });
    }
  };

  if (listings.length === 0) {
    return null;
  }

  if (listings.length === 1) {
    return (
      <div className="space-y-2">
        {title && (
          <h4 className="font-medium text-sm text-gray-700">{title}</h4>
        )}
        <ListingCard
          listing={listings[0]}
          compact={compact}
          onSave={onSaveListing}
          onClick={() => onViewListing?.(listings[0])}
          isSaved={savedListingIds.includes(listings[0].casavaId || "")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {title && (
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-sm text-gray-700">{title}</h4>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={scrollLeft}
            >
              <ArrowLeftIcon className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={scrollRight}
            >
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <ScrollArea className="w-full whitespace-nowrap" ref={scrollAreaRef}>
        <div className="flex gap-3 pb-4">
          {listings.map((listing) => (
            <div
              key={listing.casavaId}
              className={compact ? "w-80 flex-shrink-0" : "w-96 flex-shrink-0"}
            >
              <ListingCard
                listing={listing}
                compact={compact}
                onSave={onSaveListing}
                onClick={() => onViewListing?.(listing)}
                isSaved={savedListingIds.includes(listing.casavaId || "")}
              />
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
