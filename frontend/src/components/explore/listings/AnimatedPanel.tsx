// frontend/src/components/explore/listings/AnimatedPanel.tsx
import React from "react";
import { Listing, ListingSource } from "@/types";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  CalendarIcon,
  CurrencyDollarIcon,
  HomeIcon,
  MapPinIcon,
  ChatBubbleLeftIcon,
  TruckIcon,
  ArrowTopRightOnSquareIcon,
  UserIcon,
  XMarkIcon,
  GlobeAltIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
// Facebook logo will be handled with a custom SVG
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
            <XMarkIcon className="h-3 w-3" />
          </Button>
        </div>

        <div className="mb-3">
          <div
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs ${
              isFromCraigslist
                ? "bg-purple-100 text-purple-700"
                : isFromFacebook
                ? "bg-primary-light text-primary"
                : isFromAirbnb
                ? "bg-red-100 text-red-700"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            {isFromCraigslist ? (
              <GlobeAltIcon className="h-3 w-3" />
            ) : isFromFacebook ? (
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            ) : (
              <GlobeAltIcon className="h-3 w-3" />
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
              <HomeIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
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
              <MapPinIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Location</h5>
                <p className="text-gray-600 text-xs">{displayLocation}</p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <CalendarIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Availability</h5>
                <p className="text-gray-600 text-xs">
                  From {availableFrom} to {availableTo}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <CurrencyDollarIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Pricing</h5>
                <p className="text-gray-600 text-xs">
                  {typeof price === "string" && !price.startsWith("$")
                    ? `$${parseFloat(price.replace(/[^0-9.-]+/g, "")).toLocaleString() || price}`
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
              <ClockIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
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
                <UserIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium text-xs">Posted By</h5>
                  <p className="text-gray-600 text-xs">{userName}</p>
                </div>
              </div>
            )}

            <div className="flex items-start space-x-2">
              <TruckIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Amenities</h5>
                <p className="text-gray-600 text-xs">{getUtilitiesText()}</p>
                <p className="text-gray-600 text-xs">{getParkingText()}</p>
              </div>
            </div>

            {contactInfo && contactInfo !== "Not specified" && (
              <div className="flex items-start space-x-2">
                <ChatBubbleLeftIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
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
                  Visit Listing{" "}
                  <ArrowTopRightOnSquareIcon className="h-3 w-3" />
                </Button>
              </Link>
            ) : (
              <Button
                className="w-full text-xs h-8 flex items-center justify-center gap-1"
                size="sm"
                variant="default"
                disabled
              >
                Link Unavailable{" "}
                <ArrowTopRightOnSquareIcon className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
