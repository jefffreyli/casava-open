// src/components/listings/ListingCard.tsx
import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Listing, ListingIntent, ListingSource } from "@/types";
import {
  formatCurrency,
  truncateText,
  calculateRelativeTime,
} from "@/lib/utils";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import {
  FacebookLogo,
  Info,
  MagnifyingGlass,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { AnimatedPanel } from "./AnimatedPanel";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import CompareButton from "../ui/compare-button";
import useComparisonStore from "@/hooks/useComparisonStore";
import { ListingModal } from "./ListingModal";

interface ListingCardProps {
  listing: Listing;
  position: "left" | "middle" | "right";
}

export function ListingCard({ listing, position }: ListingCardProps) {
  const {
    id,
    price,
    price_negotiable,
    location,
    available_from,
    available_until,
    post_url,
    image_url,
    property_type,
    bedrooms,
    bathrooms,
    gender_preference,
    utilities_included,
    parking,
    post_time,
    description,
    user_name,
    title,
    attachments,
    intent,
    source,
  } = listing;

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [images, setImages] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const { isSelected, toggle } = useComparisonStore();

  const getFirstName = (fullName: string | undefined): string => {
    if (!fullName) return "User";

    // Split the name by spaces and take the first part
    const nameParts = fullName.trim().split(/\s+/);
    return nameParts[0] || "User";
  };

  // Extract images from listing data
  useEffect(() => {
    const extractImages = () => {
      const extractedImages: string[] = [];
      const seenUrls = new Set<string>(); // Track seen URLs to avoid duplicates

      // Function to add an image URL only if it hasn't been seen before
      const addUniqueImage = (url: string) => {
        // Standardize URL format
        const standardUrl = url.startsWith("http") ? url : `https://${url}`;

        // Extract just the path part to compare (ignoring query params that might differ)
        const urlPath = standardUrl.split("?")[0];

        if (!seenUrls.has(urlPath)) {
          seenUrls.add(urlPath);
          extractedImages.push(standardUrl);
        }
      };

      // Try to extract from image_url
      if (Array.isArray(image_url)) {
        image_url.forEach((url) => {
          if (typeof url === "string" && url.trim()) {
            addUniqueImage(url);
          }
        });
      } else if (typeof image_url === "string" && image_url.trim()) {
        addUniqueImage(image_url);
      }

      // Extract from attachments
      if (attachments && Array.isArray(attachments)) {
        attachments.forEach((attachment) => {
          if (attachment) {
            // Handle photo_image format
            if (attachment.photo_image && attachment.photo_image.uri) {
              addUniqueImage(attachment.photo_image.uri);
            }
            // Handle image format
            else if (attachment.image && attachment.image.uri) {
              addUniqueImage(attachment.image.uri);
            }
            // Handle thumbnail format
            else if (
              typeof attachment.thumbnail === "string" &&
              attachment.thumbnail.trim()
            ) {
              addUniqueImage(attachment.thumbnail);
            }
          }
        });
      }

      return extractedImages;
    };

    setImages(extractImages());
  }, [id, image_url, attachments]);

  // Format price display - improved to handle different price formats
  const formattedPrice = React.useMemo(() => {
    if (typeof price === "number") {
      return price < 1000 ? `$${price}` : `$${price.toLocaleString()}`;
    }
    // Check if the price string already has a $ sign
    if (typeof price === "string" && price.includes("$")) {
      return price;
    }
    return price;
  }, [price]);

  // Format post time as relative time with proper fallbacks
  const timeAgo = React.useMemo(() => {
    if (!post_time) return "Recently posted";

    try {
      // post_time is a string based on your types, so directly parse it
      const postDate = new Date(post_time);

      // If parsing failed, try alternative formats
      if (isNaN(postDate.getTime())) {
        // Try to extract date parts using regex
        const dateMatch = String(post_time).match(
          /(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/
        );
        if (dateMatch) {
          const [, year, month, day, hour, minute, second] = dateMatch;
          const fixedDate = new Date(
            parseInt(year),
            parseInt(month) - 1,
            parseInt(day),
            parseInt(hour),
            parseInt(minute),
            parseInt(second)
          );
          return calculateRelativeTime(fixedDate.toISOString());
        } else {
          // Last resort: current date minus random days (1-7) for visual variety
          const randomDays = Math.floor(Math.random() * 7) + 1;
          const fallbackDate = new Date();
          fallbackDate.setDate(fallbackDate.getDate() - randomDays);
          console.warn(
            `Failed to parse date ${post_time} for listing ${id}, using fallback`
          );
          return calculateRelativeTime(fallbackDate.toISOString());
        }
      }

      // Calculate relative time from parsed date
      return calculateRelativeTime(postDate.toISOString());
    } catch (error) {
      console.error("Error formatting post time", error);
      return "Recently posted";
    }
  }, [post_time, id]);
  // Format location correctly with fallbacks
  const displayLocation = React.useMemo(() => {
    if (!location) return "Location not specified";

    // Clean up location text if needed
    if (typeof location === "string") {
      // Remove any extraneous whitespace
      const cleanedLocation = location.trim().replace(/\s+/g, " ");

      // Fix capitalization if entirely lowercase
      if (cleanedLocation === cleanedLocation.toLowerCase()) {
        return cleanedLocation
          .split(/,\s*/)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(", ");
      }

      return cleanedLocation;
    }

    return location;
  }, [location]);

  // Format utilities and parking text with improved handling
  const getUtilitiesText = () => {
    if (utilities_included === true) {
      return "Utilities included";
    } else if (utilities_included === false) {
      return "Utilities not included";
    } else if (typeof utilities_included === "string") {
      return utilities_included;
    }
    return "Utilities info unavailable";
  };

  const getParkingText = () => {
    if (parking === true) {
      return "Parking available";
    } else if (parking === false) {
      return "No parking";
    } else if (typeof parking === "string") {
      return parking;
    }
    return "Parking info unavailable";
  };

  // Customize appearance based on intent
  const isLookingForHousing = intent === ListingIntent.LOOKING;

  // Determine source for display
  const isFromCraigslist = source === ListingSource.CRAIGSLIST;
  const isFromFacebook = source === ListingSource.FACEBOOK || !source; // Default to Facebook if not specified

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
    (isLookingForHousing
      ? `${user_name || "User"} looking in ${displayLocation.split(",")[0]}`
      : property_type.toLowerCase().includes("studio")
      ? `Studio in ${displayLocation.split(",")[0]}`
      : `${bedrooms ?? "1"} ${bedrooms === 1 ? "Bed" : "Beds"}${
          bathrooms
            ? ` / ${bathrooms} ${bathrooms === 1 ? "Bath" : "Baths"}`
            : ""
        } in ${displayLocation.split(",")[0]}`);

  const badgeText = isLookingForHousing
    ? "Looking for Housing"
    : `Posted by ${getFirstName(user_name) || "User"}`;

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
        className="relative border border-2 duration-200 ease-in-out hover:border-primary rounded-xl cursor-pointer"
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
                <Image
                  src={images[currentImageIndex]}
                  alt={property_type || "Property listing"}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 600px) 50vw, 28vw"
                  className="object-cover"
                  priority={true}
                  unoptimized={true}
                  onError={(e) => {
                    // Handle image load errors
                    const target = e.target as HTMLImageElement;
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
              <span className={priceStyle}>{formattedPrice}</span>
              <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                {timeAgo}
              </span>
            </div>

            {/* Title - customized based on intent */}
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {titleText}
            </h3>

            {/* Location */}
            <div className="text-gray-500 text-sm mb-2">{displayLocation}</div>

            {/* Available dates */}
            <div className="text-gray-500 text-sm mb-3">
              <span className="font-medium">
                {isLookingForHousing ? "Needed" : "Available"}:
              </span>{" "}
              {formatDate(available_from)} to {formatDate(available_until)}
            </div>

            {/* Truncated description */}
            {description && (
              <p className="text-gray-600 text-sm mb-3">
                {truncateText(description, 120)}
              </p>
            )}

            {/* Utilities included and parking info */}
            {!isLookingForHousing &&
              (utilities_included !== undefined || parking !== undefined) && (
                <div className="text-gray-600 text-sm mb-3">
                  {utilities_included !== undefined && (
                    <span>{getUtilitiesText()}</span>
                  )}
                  {utilities_included !== undefined &&
                    parking !== undefined && <span> • </span>}
                  {parking !== undefined && <span>{getParkingText()}</span>}
                </div>
              )}

            {/* Special preferences for those looking */}
            {isLookingForHousing && (
              <div className="flex flex-wrap gap-1 mb-3">
                {gender_preference && gender_preference !== "Not specified" && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                    {gender_preference}
                  </span>
                )}
                {utilities_included && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                    Utilities Preferred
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
                    isSelected={isSelected(listing.id)}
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

// Helper function for date formatting
function formatDate(dateString: string): string {
  if (!dateString) return "Not specified";

  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Flexible";

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Flexible";
  }
}
