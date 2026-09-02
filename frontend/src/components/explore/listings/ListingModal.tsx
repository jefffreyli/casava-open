import React, { useState } from "react";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  BookmarkIcon,
} from "@heroicons/react/24/outline";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import BaseSixtyFourImage from "@/components/BaseSixtyFourImage";
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { toast } from "sonner";
import { Pin } from "lucide-react";
import { useTrustAssessment } from "@/hooks/useTrustAssessment";
import { TrustSignals } from "./TrustSignals";

interface ListingModalProps {
  listing: Listing;
  isOpen: boolean;
  onClose: () => void;
  mode?: "save" | "pin"; // Add mode support
  // Backward compatibility props (will be ignored if mode="pin")
  isSaved?: boolean;
  onSavedToggle?: () => void;
}

export function ListingModal({
  listing,
  isOpen,
  onClose,
  mode = "pin", // Default to pin mode
  isSaved = false,
  onSavedToggle = () => {},
}: ListingModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { assessment, isLoading, isUnavailable } = useTrustAssessment(
    listing.id,
    isOpen
  );

  // Pin functionality
  const { pinListing, unpinListing, checkPinnedStatus } = usePinnedListings();
  const pinStatus = checkPinnedStatus(listing.id);
  const isPinned = pinStatus.isPinned;

  const imageUrls = React.useMemo(() => {
    const isImageFile = (url: string) => {
      const lowerUrl = url.toLowerCase();
      return (
        lowerUrl.endsWith(".png") ||
        lowerUrl.endsWith(".jpg") ||
        lowerUrl.endsWith(".jpeg")
      );
    };

    if (listing.images && listing.images.length > 0) {
      const firstImage = listing.images[0];
      return isImageFile(firstImage) ? listing.images : listing.images.slice(1);
    }
    return [];
  }, [listing.images]);

  const isValidPostUrl = listing.postUrl && listing.postUrl.startsWith("http");

  const handleSavedClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSavedToggle();
  };

  const handlePinClick = async (e: React.MouseEvent) => {
    e.stopPropagation();

    try {
      if (isPinned) {
        const success = await unpinListing(listing.id);
        if (success) {
          toast.success("", {
            description: "Unpinned listing",
            style: {
              color: "primary",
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

  const formatDisplayAddress = (address: Listing["address"]): string => {
    if (!address) return "Location not specified";
    const parts = [
      address.city ? capitalizeCityName(address.city) : "",
      address.state,
    ]; // Simpler for modal: City, State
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
      <DialogContent
        className="sm:w-full p-0 overflow-hidden bg-white rounded-lg shadow-2xl flex flex-col border-0 max-h-[90vh]"
        showCloseButton={false}
      >
        <div className="flex flex-col lg:flex-row flex-grow min-h-0">
          {/* Image Panel (Left) - Adjust width */}
          <div className="lg:w-[55%] bg-slate-100 flex flex-col flex-grow min-h-0 p-0">
            <div className="relative flex-grow min-h-0 flex items-center justify-center rounded-md overflow-hidden bg-slate-200">
              {imageUrls.length > 0 ? (
                <BaseSixtyFourImage
                  src={imageUrls[currentImageIndex]}
                  alt={listing.title || "Listing image"}
                  className="object-contain w-full h-full absolute inset-0"
                  fill
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-200">
                  <span className="text-slate-500">No image available</span>
                </div>
              )}
              {imageUrls.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white/70 hover:bg-white/90 text-gray-700 shadow-md"
                    onClick={() =>
                      setCurrentImageIndex(
                        (prevIndex) =>
                          (prevIndex - 1 + imageUrls.length) % imageUrls.length
                      )
                    }
                    aria-label="Previous image"
                  >
                    <ChevronLeftIcon className="h-5 w-5" />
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
                    <ChevronRightIcon className="h-5 w-5" />
                  </Button>
                </>
              )}
            </div>

            {/* Thumbnails - Horizontal Scroll pinned to bottom */}
            {imageUrls.length > 1 && (
              <div className="w-full overflow-hidden px-1 pb-2">
                <div className="flex gap-1 overflow-x-auto no-scrollbar">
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
          <div className="lg:w-[45%] p-4 flex flex-col overflow-hidden">
            <div className="flex justify-between items-start mb-2">
              <div className="flex-grow pr-2">
                <h2 className="text-xl font-semibold text-gray-800 mb-0.5 leading-tight">
                  {listing.title}
                </h2>
                <div className="flex items-center text-sm text-gray-500">
                  <Pin className="h-4 w-4 mr-1.5 flex-shrink-0 rotate-45" />
                  <span>{formatDisplayAddress(listing.address)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {mode === "pin" ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0 text-gray-400 hover:text-primary"
                    onClick={handlePinClick}
                    aria-label={isPinned ? "Unpin listing" : "Pin listing"}
                  >
                    {isPinned ? (
                      <div className="relative">
                        <Pin className="h-5 w-5 text-primary rotate-45" />
                        {pinStatus.rank && (
                          <span className="absolute -top-1 -right-1 bg-primary text-white text-[8px] rounded-full h-3 w-3 flex items-center justify-center font-bold">
                            {pinStatus.rank}
                          </span>
                        )}
                      </div>
                    ) : (
                      <Pin className="h-5 w-5 transition-colors rotate-45" />
                    )}
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0 text-gray-400 hover:text-red-500"
                    onClick={handleSavedClick}
                    aria-label={isSaved ? "Remove from saves" : "Add to saves"}
                  >
                    <BookmarkIcon
                      className={`h-5 w-5 transition-colors ${
                        isSaved ? "fill-red-500 text-red-500" : ""
                      }`}
                    />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  className="h-8 w-8 flex-shrink-0 text-gray-400 hover:text-gray-600"
                  aria-label="Close modal"
                >
                  <XMarkIcon className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {/* Key Info Bar */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-gray-200 py-4 mb-4">
              <div>
                <p className="text-sm text-gray-500">Price</p>
                <p className="text-xl font-bold text-primary">
                  {formatCurrency(listing.price)}
                  {listing.priceNegotiable && (
                    <span className="text-sm font-normal"> (Negotiable)</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Available</p>
                <p className="text-base text-gray-700 font-medium">
                  {formatDate(listing.availableFrom, "MMM d")} -{" "}
                  {formatDate(listing.availableTo, "MMM d, yyyy")}
                </p>
              </div>
              <div className="flex items-center text-base text-gray-700">
                <svg
                  className="h-5 w-5 mr-2 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 17V7a1 1 0 011-1h16a1 1 0 011 1v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM5 8h14v6H5V8z"
                  />
                </svg>{" "}
                {listing.rooms || "N/A"} bed{listing.rooms === 1 ? "" : "s"}
              </div>
              <div className="flex items-center text-base text-gray-700">
                <svg
                  className="h-5 w-5 mr-2 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 14v3a2 2 0 002 2h4a2 2 0 002-2v-3M8 14V9a2 2 0 012-2h4a2 2 0 012 2v5M8 14H6a2 2 0 01-2-2V9a2 2 0 012-2h2"
                  />
                </svg>{" "}
                {listing.bathrooms || "N/A"} bath
                {listing.bathrooms === 1 ? "" : "s"}
              </div>
            </div>

            <div className="overflow-y-auto flex-grow space-y-6 text-sm no-scrollbar pr-1">
              <TrustSignals
                assessment={assessment}
                isLoading={isLoading}
                isUnavailable={isUnavailable}
              />

              {listing.description && (
                <div className="border border-gray-200 rounded-lg p-4">
                  <h3 className="text-base font-semibold text-gray-900 mb-3">
                    Description
                  </h3>
                  <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">
                    {listing.description}
                  </p>
                </div>
              )}

              <div className="border border-gray-200 rounded-lg p-4">
                <h3 className="text-base font-semibold text-gray-900 mb-4">
                  Additional Details
                </h3>
                <div className="space-y-4">
                  <div className="space-y-3">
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
                  </div>

                  {listing.amenities && listing.amenities.length > 0 && (
                    <div className="border-t border-gray-200 pt-4">
                      <h4 className="font-medium text-gray-800 mb-3">
                        Amenities
                      </h4>
                      <ul className="space-y-2">
                        {listing.amenities.map((amenity, index) => (
                          <li key={index} className="text-sm text-gray-600">
                            • {amenity}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-4">
              <a
                href={isValidPostUrl ? listing.postUrl : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full h-11 text-sm font-medium flex items-center justify-center gap-1.5 rounded-md ${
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
                {isValidPostUrl ? "Send a Message" : "Link Unavailable"}{" "}
                <EnvelopeIcon className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
