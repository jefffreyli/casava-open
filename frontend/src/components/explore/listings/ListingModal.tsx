import React, { useState } from "react";
import Image from "next/image";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  X,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import BaseSixtyFourImage from "@/components/BaseSixtyFourImage";

interface ListingModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
  isFavorite: boolean;
  onFavoriteToggle: (isFavorite: boolean) => void;
}

export function ListingModal({
  listing,
  isOpen,
  onClose,
  isFavorite,
  onFavoriteToggle,
}: ListingModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Handle image URLs
  const imageUrls = Array.isArray(listing.imageUrl)
    ? listing.imageUrl
    : listing.imageUrl
    ? [listing.imageUrl]
    : [];

  const nextImage = () => {
    if (imageUrls.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === imageUrls.length - 1 ? 0 : prevIndex + 1
      );
    }
  };

  const prevImage = () => {
    if (imageUrls.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === 0 ? imageUrls.length - 1 : prevIndex - 1
      );
    }
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavoriteToggle(!isFavorite);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Left side - Images */}
          <div className="md:w-1/2 bg-gray-100">
            <div className="relative aspect-square">
              {imageUrls.length > 0 ? (
                <>
                  <BaseSixtyFourImage
                    src={imageUrls[currentImageIndex]}
                    alt={listing.title || "Property listing"}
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
                          onClick={() =>
                            setCurrentImageIndex(
                              (currentImageIndex - 1 + imageUrls.length) %
                                imageUrls.length
                            )
                          }
                        >
                          <X className="h-4 w-4 rotate-180" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                          onClick={() =>
                            setCurrentImageIndex(
                              (currentImageIndex + 1) % imageUrls.length
                            )
                          }
                        >
                          <X className="h-4 w-4" />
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
                  <span className="text-gray-400">No image available</span>
                </div>
              )}
            </div>

            {/* Thumbnail grid */}
            {imageUrls.length > 1 && (
              <div className="grid grid-cols-3 gap-2 p-4">
                {imageUrls.map((image, index: number) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`relative aspect-square rounded-lg overflow-hidden ${
                      index === currentImageIndex ? "ring-2 ring-primary" : ""
                    }`}
                  >
                    <BaseSixtyFourImage
                      src={image}
                      alt={`View ${index + 1}`}
                      fill
                      className="object-cover hover:opacity-90 transition-opacity"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right side - Details */}
          <div className="md:w-1/2 p-6 overflow-y-auto max-h-[80vh]">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {listing.title || listing.propertyType}
                </h2>
                <p className="text-gray-600">{listing.location}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onFavoriteToggle(!isFavorite)}
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isFavorite ? "fill-red-500 text-red-500" : "text-gray-400"
                    }`}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={onClose}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            <div className="space-y-8">
              {/* Price and Availability */}
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Price
                  </h3>
                  <p className="text-2xl font-bold text-primary">
                    $
                    {typeof listing.price === "string"
                      ? parseFloat(listing.price).toLocaleString()
                      : listing.price.toLocaleString()}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Available
                  </h3>
                  <p className="text-lg text-gray-900">
                    {formatDate(new Date(listing.availableFrom).toISOString())}{" "}
                    to {formatDate(new Date(listing.availableTo).toISOString())}
                  </p>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">
                  Description
                </h3>
                <p className="text-gray-900 whitespace-pre-wrap">
                  {listing.description}
                </p>
              </div>

              {/* Details */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">
                  Details
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-gray-900">
                      {listing.bedrooms || 0}{" "}
                      {listing.bedrooms === 1 ? "bedroom" : "bedrooms"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-900">
                      {listing.bathrooms || 0}{" "}
                      {listing.bathrooms === 1 ? "bathroom" : "bathrooms"}
                    </p>
                  </div>
                  {listing.genderPreference && (
                    <div>
                      <p className="text-gray-900">
                        {listing.genderPreference} preferred
                      </p>
                    </div>
                  )}
                  {listing.parking && (
                    <div>
                      <p className="text-gray-900">Parking available</p>
                    </div>
                  )}
                  {typeof listing.utilitiesIncluded === "string" && (
                    <div>
                      <p className="text-gray-900">
                        Utilities: {listing.utilitiesIncluded}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Contact Information */}
              {listing.contactInfo && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Contact Information
                  </h3>
                  <p className="text-gray-900">{listing.contactInfo}</p>
                </div>
              )}

              {/* External Link */}
              <div className="pt-4">
                <Button
                  className="w-full"
                  onClick={() => window.open(listing.postUrl, "_blank")}
                >
                  View Original Post
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
