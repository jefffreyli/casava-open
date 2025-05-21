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

  // Use listing.images (should be string[] or undefined)
  const imageUrls = listing.images || [];

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavoriteToggle(!isFavorite);
  };

  // Helper to format address for display
  const formatDisplayAddress = (address: Listing["address"]): string => {
    if (!address) return "Location not specified";
    const parts = [
      address.street,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ];
    return parts
      .filter(
        (p) =>
          p &&
          String(p).trim() !== "Not specified" &&
          String(p).trim() !== "N/A" &&
          String(p).trim() !== "0"
      )
      .join(", ");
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
                      const target = e.currentTarget;
                      target.onerror = null; // Prevent infinite loop if placeholder also fails
                      target.src = "https://placehold.co/600x400?text=No+Image";
                      console.error(
                        "Image load error for:",
                        imageUrls[currentImageIndex]
                      );
                    }}
                  />
                  {imageUrls.length > 1 && (
                    <div className="absolute inset-0">
                      <div className="absolute inset-0 flex items-center justify-between px-2 z-10">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                          onClick={() =>
                            // Use ChevronLeft for previous
                            setCurrentImageIndex(
                              (currentImageIndex - 1 + imageUrls.length) %
                                imageUrls.length
                            )
                          }
                          aria-label="Previous image"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-full bg-white/80 shadow-md border-none"
                          onClick={() =>
                            // Use ChevronRight for next
                            setCurrentImageIndex(
                              (currentImageIndex + 1) % imageUrls.length
                            )
                          }
                          aria-label="Next image"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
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
            {imageUrls.length > 1 && (
              <div className="grid grid-cols-3 gap-2 p-4">
                {imageUrls.map((image, index: number) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`relative aspect-square rounded-lg overflow-hidden transition-all focus:outline-none ${
                      index === currentImageIndex
                        ? "ring-2 ring-primary ring-offset-1"
                        : "hover:opacity-80"
                    }`}
                    aria-label={`View image ${index + 1}`}
                  >
                    <BaseSixtyFourImage
                      src={image}
                      alt={`Thumbnail ${index + 1}`}
                      fill
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right side - Details */}
          <div className="md:w-1/2 p-6 overflow-y-auto max-h-[calc(100vh-4rem)] md:max-h-[80vh]">
            {" "}
            {/* Adjusted max height */}
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {listing.title || listing.propertyType}
                </h2>
                {/* Use listing.address object */}
                <p className="text-gray-600">
                  {formatDisplayAddress(listing.address)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={handleFavoriteClick}
                  aria-label={
                    isFavorite ? "Remove from favorites" : "Add to favorites"
                  }
                >
                  <Heart
                    className={`h-5 w-5 transition-colors ${
                      isFavorite
                        ? "fill-red-500 text-red-500"
                        : "text-gray-400 hover:text-red-400"
                    }`}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={onClose}
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5 text-gray-500 hover:text-gray-700" />
                </Button>
              </div>
            </div>
            <div className="space-y-6">
              {" "}
              {/* Reduced spacing from space-y-8 */}
              <div className="grid grid-cols-2 gap-6">
                {" "}
                {/* Reduced spacing from gap-8 */}
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">
                    {" "}
                    {/* Reduced margin */}
                    Price
                  </h3>
                  <p className="text-2xl font-bold text-primary">
                    ${listing.price.toLocaleString()}{" "}
                    {/* Assumes price is number */}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">
                    {" "}
                    {/* Reduced margin */}
                    Available
                  </h3>
                  <p className="text-base text-gray-900">
                    {" "}
                    {/* Reduced font size */}
                    {formatDate(listing.availableFrom)} to{" "}
                    {formatDate(listing.availableTo)}
                  </p>
                </div>
              </div>
              {listing.description && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">
                    {" "}
                    {/* Reduced margin */}
                    Description
                  </h3>
                  <p className="text-gray-700 whitespace-pre-wrap text-sm leading-relaxed">
                    {" "}
                    {/* Adjusted text style */}
                    {listing.description}
                  </p>
                </div>
              )}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">
                  Details
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-gray-700">
                  {" "}
                  {/* Reduced gap and text size */}
                  {listing.rooms !== undefined && (
                    <div>
                      <p>
                        {listing.rooms}{" "}
                        {listing.rooms === 1 ? "bedroom" : "bedrooms"}
                      </p>
                    </div>
                  )}
                  {listing.bathrooms !== undefined && (
                    <div>
                      <p>
                        {listing.bathrooms}{" "}
                        {listing.bathrooms === 1 ? "bathroom" : "bathrooms"}
                      </p>
                    </div>
                  )}
                  {listing.genderPreference &&
                    listing.genderPreference !== "N/A" && (
                      <div>
                        <p>{listing.genderPreference} preferred</p>
                      </div>
                    )}
                  {listing.parking && (
                    <div>
                      <p>
                        {typeof listing.parking === "string"
                          ? listing.parking
                          : "Parking available"}
                      </p>
                    </div>
                  )}
                  {listing.utilitiesIncluded && (
                    <div>
                      <p>
                        Utilities:{" "}
                        {typeof listing.utilitiesIncluded === "string"
                          ? listing.utilitiesIncluded
                          : listing.utilitiesIncluded
                          ? "Included"
                          : "Not specified"}
                      </p>
                    </div>
                  )}
                </div>
              </div>
              {listing.contactInfo &&
                listing.contactInfo !== "Not specified" && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 mb-1">
                      Contact Information
                    </h3>
                    <p className="text-gray-700 text-sm">
                      {listing.contactInfo}
                    </p>
                  </div>
                )}
              <div className="pt-2">
                {" "}
                {/* Reduced padding */}
                <Button
                  className="w-full flex items-center justify-center gap-2"
                  onClick={() =>
                    window.open(
                      listing.postUrl,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  aria-label="View original post"
                >
                  View Original Post <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
