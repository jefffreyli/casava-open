import React, { useState } from "react";
import Image from "next/image";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface ListingModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
  isFavorite: boolean;
  onFavoriteToggle: (value: boolean) => void;
}

export function ListingModal({
  listing,
  isOpen,
  onClose,
  isFavorite,
  onFavoriteToggle,
}: ListingModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [images, setImages] = useState<string[]>([]);

  // Extract images from listing data
  React.useEffect(() => {
    const extractImages = () => {
      const extractedImages: string[] = [];
      const seenUrls = new Set<string>();

      const addUniqueImage = (url: string) => {
        const standardUrl = url.startsWith("http") ? url : `https://${url}`;
        const urlPath = standardUrl.split("?")[0];
        if (!seenUrls.has(urlPath)) {
          seenUrls.add(urlPath);
          extractedImages.push(standardUrl);
        }
      };

      if (Array.isArray(listing.image_url)) {
        listing.image_url.forEach((url) => {
          if (typeof url === "string" && url.trim()) {
            addUniqueImage(url);
          }
        });
      } else if (
        typeof listing.image_url === "string" &&
        listing.image_url.trim()
      ) {
        addUniqueImage(listing.image_url);
      }

      if (listing.attachments && Array.isArray(listing.attachments)) {
        listing.attachments.forEach((attachment) => {
          if (attachment) {
            if (attachment.photo_image?.uri) {
              addUniqueImage(attachment.photo_image.uri);
            } else if (attachment.image?.uri) {
              addUniqueImage(attachment.image.uri);
            } else if (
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
  }, [listing]);

  const nextImage = () => {
    if (images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === images.length - 1 ? 0 : prevIndex + 1
      );
    }
  };

  const prevImage = () => {
    if (images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === 0 ? images.length - 1 : prevIndex - 1
      );
    }
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavoriteToggle(!isFavorite);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] lg:max-w-[85vw] max-h-[90vh] p-0 overflow-y-auto">
        <div className="flex h-full">
          {/* Left side - Images */}
          <div className="w-[40%] h-full bg-gray-100 overflow-hidden">
            {/* Main large image */}
            <div className="relative w-full pt-[75%]">
              

              {images.length > 0 ? (
                <Image
                  src={images[currentImageIndex]}
                  alt={listing.property_type || "Property listing"}
                  fill
                  className="object-cover"
                  priority
                  unoptimized
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.onerror = null;
                    target.src = "https://placehold.co/600x400?text=No+Image";
                  }}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
                  <span className="text-gray-400">No image available</span>
                </div>
              )}

              {/* Image navigation controls */}
              {images.length > 1 && (
                <>
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-between px-4">
                    <Button
                      onClick={prevImage}
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full bg-white/80 shadow-md border-none hover:bg-white"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </Button>
                    <Button
                      onClick={nextImage}
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full bg-white/80 shadow-md border-none hover:bg-white"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </div>
                  <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2">
                    {images.map((_, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentImageIndex(index)}
                        className={`h-2 w-2 rounded-full transition-colors ${
                          index === currentImageIndex
                            ? "bg-white shadow-sm"
                            : "bg-white/50 hover:bg-white/75"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail grid */}
            {images.length > 1 && (
              <div className="grid grid-cols-3 gap-2 p-4">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`relative aspect-square rounded-lg overflow-hidden ${
                      index === currentImageIndex ? "ring-2 ring-primary" : ""
                    }`}
                  >
                    <Image
                      src={image}
                      alt={`View ${index + 1}`}
                      fill
                      className="object-cover hover:opacity-90 transition-opacity"
                      unoptimized
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right side - Details */}
          <div className="w-[60%] h-full overflow-y-auto px-8 py-6">
            <div className="flex justify-between items-start mb-8">
              <div className="max-w-[80%]">
                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                  {listing.title || listing.property_type}
                </h2>
                <p className="text-lg text-gray-500">{listing.location}</p>
              </div>

              {/* Favorite heart icon */}
              <button
                className="bg-gray-100 hover:bg-gray-200 p-2 rounded-full transition-colors duration-200 mr-4"
                onClick={handleFavoriteClick}
                aria-label={
                  isFavorite ? "Remove from favorites" : "Add to favorites"
                }
              >
                <Heart
                  className={`h-5 w-5 ${
                    isFavorite ? "fill-red-500 text-red-500" : "text-gray-400"
                  }`}
                />
              </button>
            </div>

            <div className="space-y-8">
              {/* Price and Availability */}
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Price
                  </h3>
                  <p className="text-2xl font-bold text-primary">
                    {typeof listing.price === "number"
                      ? `$${listing.price.toLocaleString()}`
                      : listing.price}
                    {listing.price_negotiable && (
                      <span className="text-base text-gray-500 ml-2">
                        (Negotiable)
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Available
                  </h3>
                  <p className="text-lg text-gray-900">
                    {formatDate(listing.available_from)} to{" "}
                    {formatDate(listing.available_until)}
                  </p>
                </div>
              </div>

              {/* Property Details */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">
                  Property Details
                </h3>
                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-lg font-medium text-gray-900">
                      {listing.bedrooms}{" "}
                      {listing.bedrooms === 1 ? "Bedroom" : "Bedrooms"}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-lg font-medium text-gray-900">
                      {listing.bathrooms}{" "}
                      {listing.bathrooms === 1 ? "Bathroom" : "Bathrooms"}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-lg font-medium text-gray-900">
                      {listing.property_type}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-lg font-medium text-gray-900">
                      {listing.utilities_included
                        ? "Utilities Included"
                        : "Utilities Not Included"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Description */}
              {listing.description && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-3">
                    Description
                  </h3>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-gray-900 whitespace-pre-line text-lg">
                      {listing.description}
                    </p>
                  </div>
                </div>
              )}

              {/* Additional Info */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">
                  Additional Information
                </h3>
                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                  {listing.gender_preference &&
                    listing.gender_preference !== "Not specified" && (
                      <p className="text-lg text-gray-900">
                        <span className="font-medium">Gender Preference:</span>{" "}
                        {listing.gender_preference}
                      </p>
                    )}
                  {listing.parking && (
                    <p className="text-lg text-gray-900">
                      <span className="font-medium">Parking:</span>{" "}
                      {listing.parking === true ? "Available" : listing.parking}
                    </p>
                  )}
                  {listing.security_deposit &&
                    listing.security_deposit !== "Not specified" && (
                      <p className="text-lg text-gray-900">
                        <span className="font-medium">Security Deposit:</span>{" "}
                        {listing.security_deposit}
                      </p>
                    )}
                </div>
              </div>

              {/* Contact Info */}
              {listing.contact_info &&
                listing.contact_info !== "Not specified" && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 mb-3">
                      Contact Information
                    </h3>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-lg text-gray-900">
                        {listing.contact_info}
                      </p>
                    </div>
                  </div>
                )}

              {/* Posted By */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">
                  Posted By
                </h3>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-lg text-gray-900">
                    {listing.user_name || "Anonymous"} on{" "}
                    {formatDate(listing.post_time)}
                  </p>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4">
                <a
                  href={listing.post_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button className="w-full text-lg py-6">
                    Visit Original Listing{" "}
                    <ExternalLink className="h-5 w-5 ml-2" />
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
