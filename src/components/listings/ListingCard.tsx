import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Listing } from "@/types";
import {
  formatCurrency,
  truncateText,
  calculateRelativeTime,
} from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FacebookLogo } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { AnimatedPanel } from "./AnimatedPanel";
import { Plus } from "@phosphor-icons/react/dist/ssr";

interface ListingCardProps {
  listing: Listing;
  expandedId: string | null;
  onToggleExpand: (id: string) => void;
  position: "left" | "middle" | "right";
}

export function ListingCard({
  listing,
  expandedId,
  onToggleExpand,
  position,
}: ListingCardProps) {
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
    attachments,
  } = listing;

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [images, setImages] = useState<string[]>([]);
  const isExpanded = expandedId === id;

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

      console.log(
        `Listing ${id}: Found ${extractedImages.length} unique images`
      );
      return extractedImages;
    };

    setImages(extractImages());
  }, [id, image_url, attachments]);

  // Format price display
  const formattedPrice =
    typeof price === "number" ? `$${price.toLocaleString()}` : price;

  // Format post time as relative time
  const timeAgo = post_time ? calculateRelativeTime(post_time) : "Unknown time";

  // Format location correctly
  const displayLocation = location || "Location not specified";

  // Format utilities and parking text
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

  const handleToggleExpand = () => {
    onToggleExpand(id);
  };

  const nextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === images.length - 1 ? 0 : prevIndex + 1
      );
    }
  };

  const prevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === 0 ? images.length - 1 : prevIndex - 1
      );
    }
  };

  // Determine which side the panel should expand from based on position
  const panelDirection = position === "right" ? "left" : "right";

  return (
    <div className="relative">
      {/* Card itself stays the same whether expanded or not */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden transition-all duration-300 h-full flex flex-col">
        {/* Image container with fixed height */}
        <div className="relative w-full h-48 bg-gray-100">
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
                      onClick={prevImage}
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      onClick={nextImage}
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
              <span className="text-gray-400">No image available</span>
            </div>
          )}
        </div>

        {/* Content section */}
        <div className="p-4 flex-grow flex flex-col">
          {/* Price and time ago */}
          <div className="flex items-center text-gray-600 text-sm mb-1">
            <span>{formattedPrice}</span>
            <span className="mx-1">·</span>
            <span>{timeAgo}</span>
          </div>

          {/* Title - Use the property type */}
          <h3 className="text-xl font-bold text-gray-900 mb-1">
            {property_type.includes("bedroom")
              ? property_type
              : `${bedrooms || 1} ${bedrooms === 1 ? "Bed" : "Beds"}${
                  bathrooms
                    ? ` / ${bathrooms} ${bathrooms === 1 ? "Bath" : "Baths"}`
                    : ""
                } in ${displayLocation.split(",")[0]}`}
          </h3>

          {/* Location */}
          <div className="text-gray-500 text-sm mb-2">{displayLocation}</div>

          {/* Available dates */}
          <div className="text-gray-500 text-sm mb-3">
            {formatDate(available_from)} to {formatDate(available_until)}
          </div>

          {/* Truncated description */}
          {description && (
            <p className="text-gray-600 text-sm mb-3">
              {truncateText(description, 100)}
            </p>
          )}

          {/* Utilities included and parking info */}
          {(utilities_included !== undefined || parking !== undefined) && (
            <div className="text-gray-600 text-sm mb-3">
              {utilities_included !== undefined && (
                <span>{getUtilitiesText()}</span>
              )}
              {utilities_included !== undefined && parking !== undefined && (
                <span> · </span>
              )}
              {parking !== undefined && <span>{getParkingText()}</span>}
            </div>
          )}

          {/* Bottom section with badge and toggle button */}
          <div className="mt-auto">
            <div className="flex justify-between items-center">
              <div className="bg-primary/10 border border-primary text-primary px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                <FacebookLogo size={14} weight="fill" />
                <span>Posted by {user_name || "User"}</span>
              </div>

              <Button
                onClick={handleToggleExpand}
                variant="outline"
                size="icon"
                className="rounded-full h-8 w-8 duration-200 flex items-center justify-center border border-gray-200"
              >
                <Plus className="h-4 w-4 text-gray-600" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable panel that slides in from the side */}
      {isExpanded && (
        <AnimatedPanel
          listing={listing}
          onClose={handleToggleExpand}
          direction={panelDirection}
        />
      )}
    </div>
  );
}

// Helper function for date formatting
function formatDate(dateString: string): string {
  if (!dateString) return "Not specified";

  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Date error";
  }
}
