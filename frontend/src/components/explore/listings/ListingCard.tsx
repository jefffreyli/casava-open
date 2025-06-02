// src/components/listings/ListingCard.tsx
import React, { useState, useEffect } from "react";
import { Listing, ListingIntent, ListingSource } from "@/types";
import { truncateText, calculateRelativeTime } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { FacebookLogo, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import BaseSixtyFourImage from "@/components/BaseSixtyFourImage";
import { useLikedListings } from "@/hooks/useLikedListings";

// Add JetBrains Mono font import
import "@fontsource/jetbrains-mono";

interface ListingCardProps {
  listing: Listing;
  position: "left" | "middle" | "right";
}

export function ListingCard({ listing }: ListingCardProps) {
  const {
    id,
    price,
    address,
    availableFrom,
    availableTo,
    imageUrl,
    rooms,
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
  const { toggleLike, checkLikeStatus } = useLikedListings();
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const checkInitialLikeStatus = async () => {
      const isLiked = await checkLikeStatus(listing.id);
      setIsFavorite(isLiked);
    };
    checkInitialLikeStatus();
  }, [listing.id, checkLikeStatus]);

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
    `${rooms || 0} ${(rooms || 0) === 1 ? "Room" : "Rooms"} in ${
      address?.city || "Unknown Location"
    }`;

  const badgeText = isLookingForHousing
    ? "Looking for Housing"
    : "Housing Available";

  const badgeIcon = isLookingForHousing ? (
    <MagnifyingGlass size={14} weight="fill" />
  ) : (
    <FacebookLogo size={14} weight="fill" />
  );

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening modal when clicking heart
    const newLikeStatus = await toggleLike(listing.id);
    setIsFavorite(newLikeStatus);
  };

  // Convert price to number if it's a string
  const priceValue = typeof price === "string" ? parseFloat(price) : price;

  // Handle image URLs
  const imageUrls = React.useMemo(() => {
    const isImageFile = (url: string) => {
      const lowerUrl = url.toLowerCase();
      return (
        lowerUrl.endsWith(".png") ||
        lowerUrl.endsWith(".jpg") ||
        lowerUrl.endsWith(".jpeg")
      );
    };

    // First check if we have images array
    if (listing.images && listing.images.length > 0) {
      const firstImage = listing.images[0];
      return isImageFile(firstImage) ? listing.images : listing.images.slice(1);
    }
    // Then check imageUrl
    if (Array.isArray(imageUrl)) {
      const firstImage = imageUrl[0];
      return isImageFile(firstImage) ? imageUrl : imageUrl.slice(1);
    }
    return imageUrl ? [imageUrl] : [];
  }, [listing.images, imageUrl]);

  // Calculate visible dots for carousel
  const visibleDots = React.useMemo(() => {
    if (imageUrls.length <= 5) return imageUrls.length;
    return 5;
  }, [imageUrls.length]);

  // Calculate which dots to show when we have more than 5 images
  const getVisibleDotIndices = React.useCallback(() => {
    if (imageUrls.length <= 5) {
      return Array.from({ length: imageUrls.length }, (_, i) => i);
    }

    // For more than 5 images, show dots that represent the current position
    const totalImages = imageUrls.length;
    const totalDots = 5;
    const step = Math.ceil(totalImages / totalDots);

    // Calculate which images to represent with dots
    const indices = [];
    for (let i = 0; i < totalDots; i++) {
      const imageIndex = Math.min(i * step, totalImages - 1);
      indices.push(imageIndex);
    }

    return indices;
  }, [imageUrls.length]);

  // Get the dot that should be highlighted
  const getActiveDotIndex = React.useCallback(() => {
    if (imageUrls.length <= 5) return currentImageIndex;

    const indices = getVisibleDotIndices();
    // Find the dot that represents the current image
    return indices.findIndex((index, i) => {
      const nextIndex = indices[i + 1];
      return (
        currentImageIndex >= index &&
        (!nextIndex || currentImageIndex < nextIndex)
      );
    });
  }, [imageUrls.length, currentImageIndex, getVisibleDotIndices]);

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
          <div className="relative w-full h-64 bg-gray-100">
            {/* Favorite heart icon */}
            <button
              className="absolute top-2 right-2 z-20 bg-white/80 hover:bg-white p-2 rounded-full transition-colors duration-200 shadow-sm"
              onClick={handleFavoriteClick}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
            >
              <Heart
                className={`h-3 w-3 ${
                  isFavorite ? "fill-red-500 text-red-500" : "text-gray-600"
                }`}
              />
            </button>

            {imageUrls.length > 0 ? (
              <>
                <BaseSixtyFourImage
                  src={imageUrls}
                  alt={title || "Property listing"}
                  fill
                  className="object-cover"
                  priority={true}
                  currentIndex={currentImageIndex}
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
                        className="h-8 w-8 rounded-md bg-white/80 shadow-md border-none"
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
                        className="h-8 w-8 rounded-md bg-white/80 shadow-md border-none"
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
                      {getVisibleDotIndices().map((_, index) => (
                        <span
                          key={index}
                          className={`h-2 w-2 rounded-md ${
                            index === getActiveDotIndex()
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
          <div className="p-3 flex-1 flex flex-col">
            {/* Title and price */}
            <div className="mb-1">
              <h3 className="text-base font-bold text-gray-900 mb-1 line-clamp-2 min-h-[2.5rem] font-['JetBrains_Mono']">
                {titleText}
              </h3>
              <p className={`text-md ${priceStyle} font-['JetBrains_Mono']`}>
                {typeof priceValue === "number"
                  ? `$${priceValue.toLocaleString()}`
                  : priceValue}
              </p>
            </div>

            {/* Location and time */}
            <div className="mb-2 flex justify-between">
              <p className="text-gray-600 text-xs">
                {address?.city
                  ? address.city.charAt(0).toUpperCase() +
                    address.city.slice(1).toLowerCase()
                  : "Unknown Location"}
              </p>
              <p className="text-gray-500 text-xs">
                Posted {calculateRelativeTime(postTime)}
              </p>
            </div>

            {/* Description */}
            <p className="text-gray-600 text-xs line-clamp-2">{description}</p>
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
