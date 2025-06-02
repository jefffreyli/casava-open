import React, { useState } from "react";
import { Listing } from "@/types";
import { ListingCard } from "@/components/explore/listings/ListingCard";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LikedListingCardProps {
  listing: Listing;
  position: "left" | "middle" | "right";
}

export function LikedListingCard({ listing, position }: LikedListingCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFavorite, setIsFavorite] = useState(true); // Always true for liked listings

  const handleUnfavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(`/api/listings/${listing.id}/unlike`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to unlike listing");
      }

      setIsFavorite(false);
      // You might want to trigger a refresh of the parent component here
      // This could be done through a callback prop
    } catch (error) {
      console.error("Error unliking listing:", error);
    }
  };

  return (
    <>
      <div className="relative">
        <ListingCard listing={listing} position={position} />
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 z-20 bg-white/80 hover:bg-white p-2 rounded-full transition-colors duration-200 shadow-sm"
          onClick={handleUnfavorite}
          aria-label="Remove from favorites"
        >
          <Heart className="h-3 w-3 fill-red-500 text-red-500" />
        </Button>
      </div>

      <ListingModal
        listing={listing}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        isFavorite={isFavorite}
        onFavoriteToggle={setIsFavorite}
      />
    </>
  );
}
