import React, { useState } from "react";
import Image from "next/image";
import { Listing } from "@/types/listing";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ExternalLink, Heart } from "lucide-react";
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

  const nextImage = () => {
    if (listing.images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === listing.images.length - 1 ? 0 : prevIndex + 1
      );
    }
  };

  const prevImage = () => {
    if (listing.images.length > 1) {
      setCurrentImageIndex((prevIndex) =>
        prevIndex === 0 ? listing.images.length - 1 : prevIndex - 1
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
              {listing.images.length > 0 ? (
                <Image
                  src={listing.images[currentImageIndex]}
                  alt={listing.title || "Property listing"}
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
              {listing.images.length > 1 && (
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
                    {listing.images.map((_, index) => (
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
            {listing.images.length > 1 && (
              <div className="grid grid-cols-3 gap-2 p-4">
                {listing.images.map((image, index) => (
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
                  {listing.title}
                </h2>
                <p className="text-lg text-gray-500">
                  {listing.address.street}, {listing.address.city},{" "}
                  {listing.address.state}
                </p>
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
                    ${listing.price.toLocaleString()}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Available
                  </h3>
                  <p className="text-lg text-gray-900">
                    {formatDate(listing.availableFrom.toISOString())} to{" "}
                    {formatDate(listing.availableTo.toISOString())}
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
                      <span className="font-medium">Rooms:</span>{" "}
                      {listing.rooms}
                    </p>
                    <p className="text-gray-900">
                      <span className="font-medium">Bathrooms:</span>{" "}
                      {listing.bathrooms}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-900">
                      <span className="font-medium">Parking:</span>{" "}
                      {listing.parking ? "Available" : "Not available"}
                    </p>
                    {listing.genderPreference && (
                      <p className="text-gray-900">
                        <span className="font-medium">Gender Preference:</span>{" "}
                        {listing.genderPreference}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Amenities */}
              {listing.amenities.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">
                    Amenities
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {listing.amenities.map((amenity, index) => (
                      <span
                        key={index}
                        className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Contact */}
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">
                  Contact
                </h3>
                <p className="text-gray-900">
                  <span className="font-medium">Method:</span>{" "}
                  {listing.contactMethod}
                </p>
              </div>

              {/* External Link */}
              {listing.postUrl && (
                <div className="pt-4">
                  <a
                    href={listing.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-primary hover:text-primary/80"
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    View Original Post
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
