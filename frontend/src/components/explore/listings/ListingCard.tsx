// src/components/listings/ListingCard.tsx
import React, { useState } from "react";
import { Listing, ListingIntent, ListingSource } from "@/types";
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
    id,
    price,
    propertyType,
    location,
    availableFrom,
    availableTo,
    imageUrl,
    bedrooms,
    bathrooms,
    genderPreference,
    utilitiesIncluded,
    parking,
    postTime,
    description,
    title,
    intent,
    source,
  } = listing;

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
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
    title ||
    `${bedrooms || 0} ${
      (bedrooms || 0) === 1 ? "Room" : "Rooms"
    } in ${location}`;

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

  // Convert price to number if it's a string
  const priceValue = typeof price === "string" ? parseFloat(price) : price;

  // Handle image URLs
  const imageUrls = Array.isArray(imageUrl)
    ? imageUrl
    : imageUrl
    ? [imageUrl]
    : [];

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

            {imageUrls.length > 0 ? (
              <>
                <BaseSixtyFourImage
                  src={imageUrls[currentImageIndex]}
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
                      imageUrls[currentImageIndex]
                    );
                  }}
                />
                {/* Image carousel controls - only show if multiple images */}
                {imageUrls.length > 1 && (
                  <div className="absolute inset-0">
                    {/* Navigation arrows */}
                    <div className="absolute inset-0 flex items-center justify-between px-2 z-10">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentImageIndex((prev) =>
                            prev === 0 ? imageUrls.length - 1 : prev - 1
                          );
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentImageIndex(
                            (prev) => (prev + 1) % imageUrls.length
                          );
                        }}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Image indicators */}
                    <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 z-10">
                      {imageUrls.map((_, index: number) => (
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
          <div className="p-4 flex-1 flex flex-col">
            {/* Title and price */}
            <div className="mb-2">
              <h3 className="text-lg font-semibold text-gray-900 line-clamp-1">
                {titleText}
              </h3>
              <p className={`text-xl ${priceStyle}`}>
                {typeof priceValue === "number"
                  ? `$${priceValue.toLocaleString()}`
                  : priceValue}
              </p>
            </div>

            {/* Location and time */}
            <div className="mb-3">
              <p className="text-gray-600 text-sm">{location}</p>
              <p className="text-gray-500 text-xs">
                Posted {calculateRelativeTime(postTime)}
              </p>
            </div>

            {/* Description */}
            <p className="text-gray-600 text-sm line-clamp-2 mb-4">
              {description}
            </p>

            {/* Bottom section with badges and compare button */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <CompareButton
                  listing={listing}
                  isSelected={isSelected(id)}
                  onToggle={toggle}
                  className="text-xs"
                />
              </div>
              {/* <div
                className={`${badgeStyle} px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1`}
              >
                {badgeIcon}
              </div> */}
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
