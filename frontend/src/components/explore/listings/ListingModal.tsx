// frontend/src/components/explore/listings/ListingModal.tsx
import React, { useState } from "react";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  MapPin,
  BedDouble,
  Bath,
  CalendarDays,
  XIcon, // Changed from X to XIcon for consistency if using lucide-react
} from "lucide-react";
import { formatDate, formatCurrency } from "@/lib/utils"; // Assuming formatCurrency exists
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

  const imageUrls = listing.images || [];
  const isValidPostUrl = listing.postUrl && listing.postUrl.startsWith("http");

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavoriteToggle(!isFavorite);
  };

  const formatDisplayAddress = (address: Listing["address"]): string => {
    if (!address) return "Location not specified";
    const parts = [address.city, address.state]; // Simpler for modal: City, State
    return parts
      .filter(
        (p) =>
          p &&
          String(p).trim() !== "Not specified" &&
          String(p).trim() !== "N/A"
      )
      .join(", ");
  };

  // Helper for amenities or details
  const renderDetailItem = (
    label: string,
    value?: string | number | boolean | null
  ) => {
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      value === false
    )
      return null;
    return (
      <li className="text-sm text-gray-600">
        <span className="font-medium text-gray-800">{label}:</span>{" "}
        {String(value === true ? "Yes" : value)}
      </li>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:w-full p-0 overflow-hidden bg-white rounded-lg shadow-2xl flex flex-col border-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="absolute top-4 right-4 z-50 h-8 w-8 rounded-full bg-black/5 hover:bg-black/10 text-gray-700 hover:text-gray-900"
          aria-label="Close modal"
        >
          <XIcon className="h-4 w-4" />
        </Button>

        <div className="flex flex-col lg:flex-row flex-grow min-h-0">
          {/* Image Panel (Left) - Adjust width */}
          <div className="lg:w-[60%] bg-slate-100 flex flex-col items-center justify-center p-1">
            <div className="relative w-full aspect-[16/9] rounded-md overflow-hidden mb-1">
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
                      target.onerror = null;
                      target.src =
                        "https://placehold.co/800x500/e2e8f0/94a3b8?text=Image+Not+Found";
                      console.error(
                        "Image load error for:",
                        imageUrls[currentImageIndex]
                      );
                    }}
                  />
                  {imageUrls.length > 1 && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/70 hover:bg-white/90 text-gray-700 shadow-md"
                        onClick={() =>
                          setCurrentImageIndex(
                            (prevIndex) =>
                              (prevIndex - 1 + imageUrls.length) %
                              imageUrls.length
                          )
                        }
                        aria-label="Previous image"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/70 hover:bg-white/90 text-gray-700 shadow-md"
                        onClick={() =>
                          setCurrentImageIndex(
                            (prevIndex) => (prevIndex + 1) % imageUrls.length
                          )
                        }
                        aria-label="Next image"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </Button>
                    </>
                  )}
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-200">
                  <span className="text-slate-500">No image available</span>
                </div>
              )}
            </div>

            {/* Thumbnails - Horizontal Scroll */}
            {imageUrls.length > 1 && (
              <div className="w-full overflow-hidden px-1">
                <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
                  {imageUrls.map((image, index: number) => (
                    <button
                      key={index}
                      onClick={() => setCurrentImageIndex(index)}
                      className={`relative aspect-square h-14 w-14 flex-shrink-0 rounded-md overflow-hidden transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                        index === currentImageIndex
                          ? "ring-2 ring-primary ring-offset-background"
                          : "opacity-60 hover:opacity-100"
                      }`}
                      aria-label={`View image ${index + 1}`}
                    >
                      <BaseSixtyFourImage
                        src={image}
                        alt={`Thumbnail ${index + 1}`}
                        fill
                        className="object-cover"
                      />
                      {index === currentImageIndex && (
                        <div className="absolute inset-0 bg-black/20"></div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Details Panel (Right) - Adjust width */}
          <div className="lg:w-[40%] p-4 flex flex-col overflow-hidden">
            <div className="flex justify-between items-start mb-2">
              <div className="flex-grow pr-2">
                <h2 className="text-lg font-semibold text-gray-800 mb-0.5 leading-tight">
                  {listing.title || listing.propertyType}
                </h2>
                <div className="flex items-center text-xs text-gray-500">
                  <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                  <span>{formatDisplayAddress(listing.address)}</span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 flex-shrink-0 text-gray-400 hover:text-red-500"
                onClick={handleFavoriteClick}
                aria-label={
                  isFavorite ? "Remove from favorites" : "Add to favorites"
                }
              >
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    isFavorite ? "fill-red-500 text-red-500" : ""
                  }`}
                />
              </Button>
            </div>

            {/* Key Info Bar */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-gray-200 py-3 mb-4">
              <div>
                <p className="text-xs text-gray-500">Price</p>
                <p className="text-lg font-bold text-primary">
                  {formatCurrency(listing.price)}
                  {listing.priceNegotiable && (
                    <span className="text-xs font-normal"> (Negotiable)</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Available</p>
                <p className="text-sm text-gray-700 font-medium">
                  {formatDate(listing.availableFrom, "MMM d")} -{" "}
                  {formatDate(listing.availableTo, "MMM d, yyyy")}
                </p>
              </div>
              <div className="flex items-center text-sm text-gray-700">
                <BedDouble className="h-4 w-4 mr-1.5 text-gray-400" />{" "}
                {listing.rooms || "N/A"} bed{listing.rooms === 1 ? "" : "s"}
              </div>
              <div className="flex items-center text-sm text-gray-700">
                <Bath className="h-4 w-4 mr-1.5 text-gray-400" />{" "}
                {listing.bathrooms || "N/A"} bath
                {listing.bathrooms === 1 ? "" : "s"}
              </div>
            </div>

            <div className="overflow-y-auto flex-grow space-y-3 sm:space-y-4 text-sm no-scrollbar pr-1">
              {listing.description && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">
                    Description
                  </h3>
                  <p className="text-gray-600 whitespace-pre-wrap leading-relaxed max-h-28 sm:max-h-32 overflow-y-auto">
                    {listing.description}
                  </p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1.5">
                  Additional Details
                </h3>
                <ul className="space-y-1 pl-1">
                  {renderDetailItem(
                    "Gender Preference",
                    listing.genderPreference === "N/A"
                      ? null
                      : listing.genderPreference
                  )}
                  {renderDetailItem("Parking", listing.parking)}
                  {renderDetailItem("Utilities", listing.utilitiesIncluded)}
                  {listing.securityDeposit &&
                    listing.securityDeposit !== "Not specified" &&
                    renderDetailItem(
                      "Security Deposit",
                      listing.securityDeposit
                    )}
                  {listing.amenities && listing.amenities.length > 0 && (
                    <li className="text-sm text-gray-600">
                      <span className="font-medium text-gray-800">
                        Amenities:
                      </span>{" "}
                      {listing.amenities.join(", ")}
                    </li>
                  )}
                </ul>
              </div>

              {listing.contactInfo &&
                listing.contactInfo !== "Not specified" && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-1">
                      Contact
                    </h3>
                    <p className="text-gray-600">{listing.contactInfo}</p>
                  </div>
                )}
            </div>

            <div className="mt-auto pt-4">
              <a
                href={isValidPostUrl ? listing.postUrl : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full h-10 text-sm font-medium flex items-center justify-center gap-1.5 rounded-md ${
                  isValidPostUrl
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
                aria-label={
                  isValidPostUrl
                    ? "View original post"
                    : "Original post link unavailable"
                }
                onClick={(e) => {
                  if (!isValidPostUrl) {
                    e.preventDefault();
                  }
                }}
              >
                {isValidPostUrl ? "View Original Post" : "Link Unavailable"}{" "}
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
