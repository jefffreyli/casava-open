import React, { useState } from "react";
import { Listing } from "@/types";
import { ListingCard } from "@/components/explore/listings/ListingCard";

interface SavedListingCardProps {
  listing: Listing;
  position: "left" | "middle" | "right";
  onUnsave?: (listingId: string) => void;
}

export function SavedListingCard({ listing, position }: SavedListingCardProps) {
  // The ListingCard component now handles its own state via the useSavedListings hook.
  // We can simply render it here. The onUnsave logic can be handled by the parent
  // component by observing the change in the saved listings list.
  return <ListingCard listing={listing} position={position} />;
}
