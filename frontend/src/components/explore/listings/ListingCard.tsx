// src/components/listings/ListingCard.tsx
import React, { useState } from "react";
import { Listing, ListingIntent, ListingSource } from "@/types/listing";
import { truncateText, calculateRelativeTime } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { FacebookLogo, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import CompareButton from "@/components/ui/compare-button";
import useComparisonStore from "@/hooks/useComparisonStore";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import BaseSixtyFourImage from "@/components/BaseSixtyFourImage";

interface ListingCardProps {
  listing: Listing;
  position: "left" | "middle" | "right";
}

export function ListingCard({ listing }: ListingCardProps) {
  const {
    casavaId,
    price,
    address,
    availableFrom,
    availableTo,
    images,
    rooms,
    bathrooms,
    genderPreference,
    amenities,
    parking,
    postTime,
    description,
    title,
    intent,
    source,
  } = listing;

  const [currentImageIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const { isSelected, toggle } = useComparisonStore();

  // Customize appearance based on intent
  const isLookingForHousing = intent === ListingIntent.LOOKING;

  // Determine source for display
  const isFromCraigslist = source === ListingSource.CRAIGSLIST;

  // Styles based on listing intent
  const cardStyle = isLookingForHousing
    ? "bg-blue-50 border-blue-200"
    : "bg-white border-gray-200";

  const priceStyle = isLookingForHousing
    ? "font-bold text-blue-600"
    : "font-bold text-primary";

  const badgeStyle = isLookingForHousing
    ? "bg-blue-100 border border-blue-300 text-blue-700"
    : "bg-primary/10 border border-primary text-primary";

  // Source badge style
  const sourceBadgeStyle = isFromCraigslist
    ? "bg-purple-100 border border-purple-300 text-purple-700"
    : "bg-blue-100 border border-blue-300 text-blue-700";

  // Customize display text based on intent
  const titleText =
    title || `${rooms} ${rooms === 1 ? "Room" : "Rooms"} in ${address.city}`;

  const badgeText = isLookingForHousing
    ? "Looking for Housing"
    : "Housing Available";

  const badgeIcon = isLookingForHousing ? (
    <MagnifyingGlass size={14} weight="fill" />
  ) : (
    <FacebookLogo size={14} weight="fill" />
  );

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening modal when clicking heart
    setIsFavorite(!isFavorite);
  };

  return (
    <>
      <div
        className="relative border-2 duration-200 ease-in-out hover:border-primary rounded-xl cursor-pointer"
        onClick={() => setIsModalOpen(true)}
      >
        {/* Card itself stays the same whether expanded or not */}
        <div
          className={`${cardStyle} rounded-xl overflow-hidden transition-all duration-300 h-full flex flex-col`}
        >
          {/* Image container with fixed height */}
          <div className="relative w-full h-48 bg-gray-100">
            {/* Favorite heart icon */}
            <button
              className="absolute top-2 right-2 z-20 bg-white/30 backdrop-blur-sm hover:bg-white/50 p-1 rounded-full transition-colors duration-200"
              onClick={handleFavoriteClick}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
            >
              <Heart
                className={`h-4 w-4 ${
                  isFavorite ? "fill-red-500 text-red-500" : "text-white"
                } drop-shadow-sm`}
              />
            </button>

            {images.length > 0 ? (
              <>
                <BaseSixtyFourImage
                  src={images[currentImageIndex]}
                  alt={title || "Property listing"}
                  fill
                  className="object-cover"
                  priority={true}
                  onError={(
                    e: React.SyntheticEvent<HTMLImageElement, Event>
                  ) => {
                    // Handle image load errors
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = "https://placehold.co/600x400?text=No+Image";
                    console.error(
                      "Image load error for:",
                      images[currentImageIndex]
                    );
                  }}
                />
                {/* Image carousel controls - only show if multiple images */}
                {images.length > 1 && (
                  <div className="absolute inset-0">
                    {/* Navigation arrows */}
                    <div className="absolute inset-0 flex items-center justify-between px-2 z-10">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Image indicators */}
                    <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 z-10">
                      {images.map((_, index) => (
                        <span
                          key={index}
                          className={`h-2 w-2 rounded-full ${
                            index === currentImageIndex
                              ? "bg-white shadow-sm"
                              : "bg-white/50"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
                {isLookingForHousing ? (
                  <div className="text-center p-4">
                    <MagnifyingGlass className="h-8 w-8 mx-auto mb-2 text-blue-400" />
                    <span className="text-gray-600">Housing Wanted</span>
                  </div>
                ) : (
                  <span className="text-gray-400">No image available</span>
                )}
              </div>
            )}

            {/* Source badge - top left */}
            <div className="absolute top-2 left-2">
              <span
                className={`${sourceBadgeStyle} px-2 py-1 rounded-full text-xs font-bold`}
              >
                {isFromCraigslist ? "Craigslist" : "Facebook"}
              </span>
            </div>

            {/* Intent badge - top right (moved to account for favorite button) */}
            {isLookingForHousing && (
              <div className="absolute top-2 right-12 bg-blue-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                Housing Wanted
              </div>
            )}
          </div>

          {/* Content section */}
          <div className="p-4 flex-grow flex flex-col">
            {/* Price and time ago */}
            <div className="flex items-center justify-between text-gray-600 text-sm mb-1">
              <span className={priceStyle}>${price}</span>
              <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                {calculateRelativeTime(postTime)}
              </span>
            </div>

            {/* Title - customized based on intent */}
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {titleText}
            </h3>

            {/* Location */}
            <div className="text-gray-500 text-sm mb-2">
              {address.street}, {address.city}, {address.state}
            </div>

            {/* Available dates */}
            <div className="text-gray-500 text-sm mb-3">
              <span className="font-medium">
                {isLookingForHousing ? "Needed" : "Available"}:
              </span>{" "}
              {availableFrom.toLocaleDateString()} to{" "}
              {availableTo.toLocaleDateString()}
            </div>

            {/* Truncated description */}
            {description && (
              <p className="text-gray-600 text-sm mb-3">
                {truncateText(description, 120)}
              </p>
            )}

            {/* Utilities included and parking info */}
            {!isLookingForHousing && (
              <div className="text-gray-600 text-sm mb-3">
                {amenities.length > 0 && <span>{amenities.join(", ")}</span>}
                {amenities.length > 0 && parking && <span> • </span>}
                {parking && <span>Parking available</span>}
              </div>
            )}

            {/* Special preferences for those looking */}
            {isLookingForHousing && (
              <div className="flex flex-wrap gap-1 mb-3">
                {genderPreference && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                    {genderPreference}
                  </span>
                )}
                {amenities.length > 0 && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                    {amenities.join(", ")}
                  </span>
                )}
                {parking && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                    Parking Needed
                  </span>
                )}
              </div>
            )}

            {/* Bottom section with badge and toggle button */}
            <div className="mt-auto">
              <div className="flex justify-between flex-col items-start space-y-2">
                <div className="flex items-center gap-2 justify-between w-full">
                  <CompareButton
                    listing={listing}
                    isSelected={isSelected(casavaId)}
                    onToggle={toggle}
                    className="text-xs"
                  />
                </div>
                <div
                  className={`${badgeStyle} px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1`}
                >
                  {badgeIcon}
                  <span>{badgeText}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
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
