// frontend/src/components/explore/listings/AnimatedPanel.tsx
import React from "react";
import { Listing, ListingSource } from "@/types";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  Calendar,
  CircleDollarSign,
  Home,
  MapPin,
  MessageSquare,
  Car,
  ExternalLink,
  User,
  X,
  Globe,
  Clock,
} from "lucide-react";
import { FacebookLogo } from "@phosphor-icons/react/dist/ssr";
import { calculateRelativeTime } from "@/lib/utils";

interface AnimatedPanelProps {
  listing: Listing;
  onClose: () => void;
  direction: "left" | "right";
}

export function AnimatedPanel({
  listing,
  onClose,
  direction,
}: AnimatedPanelProps) {
  const {
    price,
    priceNegotiable,
    address,
    availableFrom,
    availableTo,
    postUrl,
    rooms,
    bathrooms,
    utilitiesIncluded,
    parking,
    postTime,
    description,
    contactInfo,
    securityDeposit,
    userName,
    source,
    title,
    updatedAt,
  } = listing;

  const isFromCraigslist = source === ListingSource.CRAIGSLIST;
  const isFromFacebook =
    source === ListingSource.FACEBOOK ||
    source === ListingSource.FACEBOOK_APIFY;
  const isFromAirbnb = source === ListingSource.AIRBNB;

  const originalPostTimeAgo = React.useMemo(() => {
    if (!postTime) return "Unknown time";
    return calculateRelativeTime(postTime);
  }, [postTime]);

  const casavaLastUpdatedAgo = React.useMemo(() => {
    if (!updatedAt) return "Not yet updated";
    return calculateRelativeTime(updatedAt);
  }, [updatedAt]);

  const displayLocation = React.useMemo(() => {
    if (!address) return "Location not specified";
    return `${address.city}, ${address.state}`;
  }, [address]);

  const getUtilitiesText = () => {
    if (utilitiesIncluded === true) {
      return "Utilities included";
    } else if (utilitiesIncluded === false) {
      return "Utilities not included";
    } else if (typeof utilitiesIncluded === "string") {
      return utilitiesIncluded;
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

  const animationClasses = "animate-in fade-in duration-300";
  const isValidPostUrl =
    postUrl !== null && postUrl !== undefined && postUrl.startsWith("http");

  // Add debug logging
  React.useEffect(() => {
    console.log("Listing postUrl:", {
      postUrl,
      isValidPostUrl,
      source: listing.source,
      title: listing.title,
    });
  }, [postUrl, isValidPostUrl, listing.source, listing.title]);

  return (
    <div
      className={`absolute top-0 ${direction}-full w-64 h-full z-10 ${animationClasses}`}
    >
      <div className="bg-white rounded-xl border border-gray-200 p-4 h-full overflow-y-auto shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-base font-bold text-primary">Details</h3>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={onClose}
            aria-label="Close details panel"
          >
            <X className="h-3 w-3" />
          </Button>
        </div>

        <div className="mb-3">
          <div
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs ${
              isFromCraigslist
                ? "bg-purple-100 text-purple-700"
                : isFromFacebook
                ? "bg-blue-100 text-blue-700"
                : isFromAirbnb
                ? "bg-red-100 text-red-700"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            {isFromCraigslist ? (
              <Globe className="h-3 w-3" />
            ) : isFromFacebook ? (
              <FacebookLogo size={12} weight="fill" />
            ) : (
              <Globe className="h-3 w-3" />
            )}
            <span>
              {isFromCraigslist
                ? "Craigslist"
                : isFromFacebook
                ? "Facebook"
                : isFromAirbnb
                ? "Airbnb"
                : "Other"}
            </span>
          </div>
        </div>

        {title && (
          <div className="mb-3">
            <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
          </div>
        )}

        <div className="space-y-4 text-sm">
          <div className="space-y-2">
            <div className="flex items-start space-x-2">
              <Home className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Property</h5>
                {(rooms || bathrooms) && (
                  <p className="text-gray-600 text-xs">
                    {rooms && `${rooms} ${rooms === 1 ? "Bed" : "Beds"}`}
                    {rooms && bathrooms && " · "}
                    {bathrooms &&
                      `${bathrooms} ${bathrooms === 1 ? "Bath" : "Baths"}`}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Location</h5>
                <p className="text-gray-600 text-xs">{displayLocation}</p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Availability</h5>
                <p className="text-gray-600 text-xs">
                  From {availableFrom} to {availableTo}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <CircleDollarSign className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Pricing</h5>
                <p className="text-gray-600 text-xs">
                  {typeof price === "number"
                    ? `$${price.toLocaleString()}`
                    : price}
                  {priceNegotiable && " (Negotiable)"}
                </p>
                {securityDeposit && securityDeposit !== "Not specified" && (
                  <p className="text-gray-600 text-xs">
                    Security Deposit: {securityDeposit}
                  </p>
                )}
              </div>
            </div>
          </div>

          <hr className="border-gray-200" />

          <div className="space-y-2">
            <div className="flex items-start space-x-2">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Timestamps</h5>
                <p className="text-gray-600 text-xs">
                  Originally Posted: {originalPostTimeAgo}
                </p>
                <p className="text-gray-600 text-xs">
                  Casava Updated: {casavaLastUpdatedAgo}
                </p>
              </div>
            </div>

            {userName && (
              <div className="flex items-start space-x-2">
                <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium text-xs">Posted By</h5>
                  <p className="text-gray-600 text-xs">{userName}</p>
                </div>
              </div>
            )}

            <div className="flex items-start space-x-2">
              <Car className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Amenities</h5>
                <p className="text-gray-600 text-xs">{getUtilitiesText()}</p>
                <p className="text-gray-600 text-xs">{getParkingText()}</p>
              </div>
            </div>

            {contactInfo && contactInfo !== "Not specified" && (
              <div className="flex items-start space-x-2">
                <MessageSquare className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium text-xs">Contact</h5>
                  <p className="text-gray-600 text-xs">{contactInfo}</p>
                </div>
              </div>
            )}
          </div>

          <hr className="border-gray-200" />

          {description && (
            <div>
              <h5 className="font-medium text-xs mb-1">Description</h5>
              <p className="text-gray-600 text-xs whitespace-pre-line">
                {description}
              </p>
            </div>
          )}

          <div className="pt-2">
            {isValidPostUrl ? (
              <Link
                href={postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <Button
                  className="w-full text-xs h-8 flex items-center justify-center gap-1"
                  size="sm"
                  variant="default"
                >
                  Visit Listing <ExternalLink className="h-3 w-3" />
                </Button>
              </Link>
            ) : (
              <Button
                className="w-full text-xs h-8 flex items-center justify-center gap-1"
                size="sm"
                variant="default"
                disabled
              >
                Link Unavailable <ExternalLink className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
