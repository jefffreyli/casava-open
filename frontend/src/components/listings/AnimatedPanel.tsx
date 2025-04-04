import React from "react";
import { Listing, ListingSource } from "@/types";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import { FacebookLogo } from "@phosphor-icons/react/dist/ssr";
import { formatDate, calculateRelativeTime } from "@/lib/utils";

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
    id,
    price,
    price_negotiable,
    location,
    available_from,
    available_until,
    post_url,
    property_type,
    bedrooms,
    bathrooms,
    gender_preference,
    utilities_included,
    parking,
    post_time,
    description,
    contact_info,
    security_deposit,
    user_name,
    source,
    title,
  } = listing;

  // Determine if listing is from Craigslist
  const isFromCraigslist = source === ListingSource.CRAIGSLIST;

  // Fix 2: Format post time as relative time
  const timeAgo = React.useMemo(() => {
    if (!post_time) return "Unknown time";
    return calculateRelativeTime(post_time);
  }, [post_time]);

  // Fix 3: Format location correctly
  const displayLocation = React.useMemo(() => {
    if (!location) return "Location not specified";
    return location;
  }, [location]);

  // Fix 4: Format utilities and parking text correctly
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

  // Use fade-in animation instead of slide-in
  const animationClasses = "animate-in fade-in duration-300";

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
          >
            <X className="h-3 w-3" />
          </Button>
        </div>

        {/* Source indicator */}
        <div className="mb-3">
          <div
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs ${
              isFromCraigslist
                ? "bg-purple-100 text-purple-700"
                : "bg-blue-100 text-blue-700"
            }`}
          >
            {isFromCraigslist ? (
              <Globe className="h-3 w-3" />
            ) : (
              <FacebookLogo size={12} weight="fill" />
            )}
            <span>{isFromCraigslist ? "Craigslist" : "Facebook"}</span>
          </div>
        </div>

        {/* Title for Craigslist listings */}
        {title && (
          <div className="mb-3">
            <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
          </div>
        )}

        <div className="space-y-4 text-sm">
          {/* Property Info */}
          <div className="space-y-2">
            <div className="flex items-start space-x-2">
              <Home className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Property</h5>
                <p className="text-gray-600 text-xs">{property_type}</p>
                {(bedrooms || bathrooms) && (
                  <p className="text-gray-600 text-xs">
                    {bedrooms &&
                      `${bedrooms} ${bedrooms === 1 ? "Bed" : "Beds"}`}
                    {bedrooms && bathrooms && " · "}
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
                  From {available_from} to {available_until}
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
                  {price_negotiable && " (Negotiable)"}
                </p>
                {security_deposit && security_deposit !== "Not specified" && (
                  <p className="text-gray-600 text-xs">
                    Security Deposit: {security_deposit}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Divider */}
          <hr className="border-gray-200" />

          {/* Additional Info */}
          <div className="space-y-2">
            {/* Time posted instead of gender */}
            <div className="flex items-start space-x-2">
              <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Posted</h5>
                <p className="text-gray-600 text-xs">{timeAgo}</p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <Car className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium text-xs">Amenities</h5>
                <p className="text-gray-600 text-xs">{getUtilitiesText()}</p>
                <p className="text-gray-600 text-xs">{getParkingText()}</p>
              </div>
            </div>

            {contact_info && contact_info !== "Not specified" && (
              <div className="flex items-start space-x-2">
                <MessageSquare className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium text-xs">Contact</h5>
                  <p className="text-gray-600 text-xs">{contact_info}</p>
                </div>
              </div>
            )}

            {user_name && (
              <div className="flex items-start space-x-2">
                <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium text-xs">Posted By</h5>
                  <p className="text-gray-600 text-xs">{user_name}</p>
                </div>
              </div>
            )}
          </div>

          {/* Divider */}
          <hr className="border-gray-200" />

          {/* Description */}
          {description && (
            <div>
              <h5 className="font-medium text-xs mb-1">Description</h5>
              <p className="text-gray-600 text-xs whitespace-pre-line">
                {description}
              </p>
            </div>
          )}

          {/* Action button */}
          <div className="pt-2">
            <Button
              className="w-full text-xs h-8 flex items-center justify-center gap-1"
              size="sm"
              variant="default"
              onClick={() => {
                window.open(post_url, "_blank", "noopener,noreferrer");
              }}
            >
              Visit Listing <ExternalLink className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
