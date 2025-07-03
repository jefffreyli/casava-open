// src/components/listings/ListingCard.tsx
import React, { useState } from "react";
import { Listing, ListingIntent, ListingSource } from "@/types";
import { calculateRelativeTime } from "@/lib/utils";
import {
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";
import { MagnifyingGlassIcon, MapPinIcon } from "@heroicons/react/24/outline";
import { MapPinIcon as MapPinIconSolid } from "@heroicons/react/24/solid";
// Facebook logo will be handled with a custom SVG
import { Button } from "@/components/ui/button";
import { ListingModal } from "@/components/explore/listings/ListingModal";
import BaseSixtyFourImage from "@/components/BaseSixtyFourImage";
import { useSavedListings } from "@/hooks/useSavedListings";
import { usePinnedListings } from "@/hooks/usePinnedListings";

// Add JetBrains Mono font import
import "@fontsource/jetbrains-mono";
import { toast } from "sonner";

interface ListingCardProps {
  listing: Listing;
  mode?: "save" | "pin"; // Whether to show save or pin button
  showPinButton?: boolean; // Alternative way to control pin button display
}

export function ListingCard({
  listing,
  mode = "save",
  showPinButton = false,
}: ListingCardProps) {
  const {
    title,
    description,
    price,
    imageUrl,
    address,
    availableFrom,
    availableTo,
    source,
    intent,
    postTime,
  } = listing;

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { toggleSave, checkSavedStatus } = useSavedListings();
  const { pinListing, unpinListing, checkPinnedStatus } = usePinnedListings();

  const isSaved = checkSavedStatus(listing.id);
  const pinStatus = checkPinnedStatus(listing.id);
  const isPinned = pinStatus.isPinned;

  // Determine which button to show
  const shouldShowPinButton = mode === "pin" || showPinButton;

  // Customize appearance based on intent
  const isLookingForHousing = intent === ListingIntent.LOOKING;

  // Determine source for display
  const isFromCraigslist = source === ListingSource.CRAIGSLIST;
  const isFromFacebook =
    source === ListingSource.FACEBOOK ||
    source === ListingSource.FACEBOOK_APIFY;
  const isFromAirbnb = source === ListingSource.AIRBNB;
  const isFromRednote = source === ListingSource.REDNOTE;
  const isFromFurnishedFinder = source === ListingSource.FURNISHEDFINDER;

  // Styles based on listing intent
  const cardStyle = isLookingForHousing
    ? "bg-primary-light border-primary/20"
    : "bg-white border-gray-200";

  const priceStyle = isLookingForHousing
    ? "font-bold text-primary"
    : "font-bold text-primary";

  // Add price type determination
  const getPriceType = () => {
    // Check if price includes "/day" or "/mo" indicator
    if (typeof price === 'string') {
      if (price.toLowerCase().includes('/day')) return '/day';
      if (price.toLowerCase().includes('/mo')) return '/mo';
    }
    // Default to monthly if not specified
    return '/mo';
  };

  // Source badge style based on platform
  const sourceBadgeStyle = isFromCraigslist
    ? "bg-purple-100 border border-purple-300 text-purple-700"
    : isFromFacebook
    ? "bg-blue-100 border border-blue-300 text-blue-700"
    : isFromAirbnb
    ? "bg-red-100 border border-red-300 text-red-700"
    : isFromRednote
    ? "bg-red-100 border border-red-300 text-red-700"
    : isFromFurnishedFinder
    ? "bg-yellow-100 border border-yellow-300 text-yellow-700"
    : "bg-gray-100 border border-gray-300 text-gray-700";

  const capitalizeCityName = (city: string): string => {
    // Special cases for city names
    const specialCases: { [key: string]: string } = {
      "long island city": "Long Island City",
      "new york city": "New York City",
      "san francisco": "San Francisco",
      "los angeles": "Los Angeles",
      "san diego": "San Diego",
      "san jose": "San Jose",
      "las vegas": "Las Vegas",
      "salt lake city": "Salt Lake City",
      "kansas city": "Kansas City",
      "oklahoma city": "Oklahoma City",
      "fort worth": "Fort Worth",
      "fort lauderdale": "Fort Lauderdale",
      "fort wayne": "Fort Wayne",
      "fort collins": "Fort Collins",
      "fort smith": "Fort Smith",
      "fort myers": "Fort Myers",
      "fort pierce": "Fort Pierce",
      "fort walton beach": "Fort Walton Beach",
      "fort dodge": "Fort Dodge",
      "fort morgan": "Fort Morgan",
      "fort polk": "Fort Polk",
      "fort riley": "Fort Riley",
      "fort hood": "Fort Hood",
      "fort bliss": "Fort Bliss",
      "fort lewis": "Fort Lewis",
      "fort bragg": "Fort Bragg",
      "fort benning": "Fort Benning",
      "fort campbell": "Fort Campbell",
      "fort knox": "Fort Knox",
      "fort leavenworth": "Fort Leavenworth",
      "fort meade": "Fort Meade",
      "fort dix": "Fort Dix",
      "fort drum": "Fort Drum",
      "fort gordon": "Fort Gordon",
      "fort jackson": "Fort Jackson",
      "fort lee": "Fort Lee",
      "fort leonard wood": "Fort Leonard Wood",
      "fort sill": "Fort Sill",
      "fort stewart": "Fort Stewart",
      "fort wainwright": "Fort Wainwright",
      "fort carson": "Fort Carson",
      "fort irwin": "Fort Irwin",
      "fort huachuca": "Fort Huachuca",
      "fort hunter liggett": "Fort Hunter Liggett",
      "fort mccoy": "Fort McCoy",
      "fort pickett": "Fort Pickett",
      "fort polk south": "Fort Polk South",
      "fort riley north": "Fort Riley North",
      "fort sill north": "Fort Sill North",
      "fort stewart south": "Fort Stewart South",
      "fort wainwright north": "Fort Wainwright North",
      "fort carson north": "Fort Carson North",
      "fort irwin north": "Fort Irwin North",
      "fort huachuca north": "Fort Huachuca North",
      "fort hunter liggett north": "Fort Hunter Liggett North",
      "fort mccoy north": "Fort McCoy North",
      "fort pickett north": "Fort Pickett North",
    };

    // Convert to lowercase for comparison
    const lowerCity = city.toLowerCase();

    // Check if it's a special case
    if (specialCases[lowerCity]) {
      return specialCases[lowerCity];
    }

    // Handle regular city names
    return city
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

  const handleSavedClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening modal when clicking save
    if (isSaved) {
      toast.success("", {
        description: "Removed from saved listings",
        style: {
          color: "red",
        },
      });
    } else {
      toast.success("", {
        description: "Added to saved listings",
        style: {
          color: "green",
        },
      });
    }
    await toggleSave(listing.id);
  };

  const handlePinClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening modal when clicking pin

    try {
      if (isPinned) {
        const success = await unpinListing(listing.id);
        if (success) {
          toast.success("", {
            description: "Unpinned listing",
            style: {
              color: "orange",
            },
          });
        }
      } else {
        const success = await pinListing(listing.id);
        if (success) {
          // Get the updated pin status to show rank
          const updatedStatus = checkPinnedStatus(listing.id);
          const rankText = updatedStatus.rank ? `#${updatedStatus.rank}` : "";
          toast.success("", {
            description: `Pinned as ${rankText}`,
            style: {
              color: "green",
            },
          });
        }
        // Error handling is done in the hook with toasts
      }
    } catch (error) {
      console.error("Error handling pin click:", error);
    }
  };

  // Handle price formatting - price is now a string
  const formatPrice = (price: string | number | undefined | null) => {
    const priceStr = String(price ?? "N/A");
    if (priceStr === "N/A" || priceStr.startsWith("$")) {
      return priceStr;
    }
    const numericPrice = parseFloat(priceStr);
    if (isNaN(numericPrice)) {
      return priceStr; // Return original string if can't parse
    }
    return `$${numericPrice.toLocaleString()}`;
  };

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

  // Calculate which dots to show when we have more than 5 images
  const getVisibleDotIndices = React.useCallback(() => {
    if (imageUrls.length <= 5) {
      return Array.from({ length: imageUrls.length }, (_, i) => i);
    }
    // For more than 5 images, show a sliding window of 5 dots centered on the current image
    const totalImages = imageUrls.length;
    const totalDots = 5;
    let start = Math.max(0, currentImageIndex - Math.floor(totalDots / 2));
    let end = start + totalDots;
    if (end > totalImages) {
      end = totalImages;
      start = end - totalDots;
    }
    return Array.from({ length: totalDots }, (_, i) => start + i);
  }, [imageUrls.length, currentImageIndex]);

  // Get the active dot index in the visible dots
  const getActiveDotIndex = React.useCallback(() => {
    const visibleIndices = getVisibleDotIndices();
    return visibleIndices.indexOf(currentImageIndex);
  }, [getVisibleDotIndices, currentImageIndex]);

  const formatAvailableDates = (
    from?: string | Date,
    to?: string | Date
  ): string => {
    if (!from) return "No start date mentioned";

    const formatDate = (date: string | Date) => {
      const d = new Date(date);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    };

    const startDate = formatDate(from);

    // If no end date or same as start date, just return start date
    if (!to || new Date(from).getTime() === new Date(to).getTime()) {
      return `Available from ${startDate}`;
    }

    const endDate = formatDate(to);
    return `Available ${startDate} - ${endDate}`;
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
          <div className="relative w-full h-64 bg-gray-100">
            {shouldShowPinButton ? (
              <button
                className="absolute top-2 right-2 z-20 bg-white/80 hover:bg-white p-2 rounded-full transition-colors duration-200 shadow-sm"
                onClick={handlePinClick}
                aria-label={isPinned ? "Unpin listing" : "Pin listing"}
              >
                {isPinned ? (
                  <div className="relative">
                    <MapPinIconSolid className="h-3 w-3 text-primary" />
                    {pinStatus.rank && (
                      <span className="absolute -top-1 -right-1 bg-primary text-white text-[8px] rounded-full h-3 w-3 flex items-center justify-center font-bold">
                        {pinStatus.rank}
                      </span>
                    )}
                  </div>
                ) : (
                  <MapPinIcon className="h-3 w-3 text-gray-600" />
                )}
              </button>
            ) : (
              <button
                className="absolute top-2 right-2 z-20 bg-white/80 hover:bg-white p-2 rounded-full transition-colors duration-200 shadow-sm"
                onClick={handleSavedClick}
                aria-label={
                  isSaved ? "Remove from favorites" : "Add to favorites"
                }
              >
                <BookmarkIcon
                  className={`h-3 w-3 ${
                    isSaved ? "fill-red-500 text-red-500" : "text-gray-600"
                  }`}
                />
              </button>
            )}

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
                        <ChevronLeftIcon className="h-4 w-4" />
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
                        <ChevronRightIcon className="h-4 w-4" />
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
                    <MagnifyingGlassIcon className="h-8 w-8 mx-auto mb-2 text-primary/70" />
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
                {isFromCraigslist
                  ? "Craigslist"
                  : isFromFacebook
                  ? "Facebook"
                  : isFromAirbnb
                  ? "Airbnb"
                  : isFromRednote
                  ? "RedNote"
                  : isFromFurnishedFinder
                  ? "Furnished Finder"
                  : "Other"}
              </span>
            </div>

            {/* Intent badge - top right (moved to account for favorite button) */}
            {isLookingForHousing && (
              <div className="absolute top-2 right-12 bg-primary text-white px-3 py-1 rounded-full text-xs font-bold">
                Housing Wanted
              </div>
            )}
          </div>

          {/* Content section */}
          <div className="p-3 flex-1 flex flex-col">
            {/* Title and price */}
            <div className="mb-1">
              <h3 className="text-base font-bold text-gray-900 mb-1 line-clamp-2 min-h-[2.5rem] font-['JetBrains_Mono']">
                {title}
              </h3>
              <p className={`text-lg ${priceStyle} font-['JetBrains_Mono']`}>
                {formatPrice(price)}
                <span className="text-sm font-normal text-gray-500">{getPriceType()}</span>
              </p>
            </div>

            {/* Location and time */}
            <div className="mb-2 flex flex-col gap-1">
              <div className="flex justify-between">
                <p className="text-gray-600 text-xs">
                  {address?.city
                    ? capitalizeCityName(address.city)
                    : "Unknown Location"}
                </p>
                <p className="text-gray-500 text-xs">
                  Posted {calculateRelativeTime(postTime)}
                </p>
              </div>
              <p className="text-gray-600 text-xs">
                {formatAvailableDates(availableFrom, availableTo)}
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
        mode={mode}
        isSaved={isSaved}
        onSavedToggle={() => toggleSave(listing.id)}
      />
    </>
  );
}
