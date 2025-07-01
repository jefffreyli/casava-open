import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Listing } from "@/types";
import {
  MapPinIcon,
  HomeIcon,
  CurrencyDollarIcon,
  CalendarIcon,
  HeartIcon,
} from "@heroicons/react/24/outline";
import { HeartIcon as HeartIconSolid } from "@heroicons/react/24/solid";
import Image from "next/image";

interface ListingCardProps {
  listing: Listing;
  compact?: boolean;
  onSave?: (listing: Listing) => void;
  onUnpin?: (listingId: string) => void;
  onClick?: () => void;
  isSaved?: boolean;
  isPinned?: boolean;
  rank?: number;
}

export function ListingCard({
  listing,
  compact = false,
  onSave,
  onClick,
  isSaved = false,
}: ListingCardProps) {
  const formatPrice = (price: string) => {
    // If already formatted or "N/A", return as is
    if (price === "N/A" || price.startsWith("$")) {
      return price;
    }
    // Try to parse as number
    const numericPrice = parseFloat(price);
    if (isNaN(numericPrice)) {
      return price; // Return original string if can't parse
    }

    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
    }).format(numericPrice);
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const getImageUrl = () => {
    if (listing.images && listing.images.length > 0) {
      return listing.images[0];
    }
    return "/placeholder-apartment.jpg"; // Fallback image
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSave) {
      onSave(listing);
    }
  };

  // Safe address helper
  const getAddressString = () => {
    if (!listing.address) {
      return "Location not specified";
    }

    // If address is a string, return it directly
    if (typeof listing.address === "string") {
      return listing.address;
    }

    // If address is an object, build the string safely
    const parts = [];
    if (listing.address.street) parts.push(listing.address.street);
    if (listing.address.city) parts.push(listing.address.city);
    if (listing.address.state) parts.push(listing.address.state);
    if (listing.address.postalCode) parts.push(listing.address.postalCode);

    return parts.length > 0 ? parts.join(", ") : "Location not specified";
  };

  const getCityString = () => {
    if (!listing.address) return "";

    if (typeof listing.address === "string") {
      return listing.address;
    }

    return listing.address.city || "Unknown City";
  };

  if (compact) {
    return (
      <Card
        className="cursor-pointer border border-gray-200 hover:border-gray-300 transition-colors"
        onClick={onClick}
      >
        <CardContent className="p-3">
          <div className="flex gap-3">
            {/* Image */}
            <div className="relative w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden">
              <Image
                src={getImageUrl()}
                alt={listing.title}
                fill
                className="object-cover"
                sizes="64px"
              />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-sm line-clamp-1 text-gray-900">
                    {listing.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-semibold text-primary text-sm">
                      {formatPrice(listing.price)}/mo
                    </span>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <HomeIcon className="w-3 h-3" />
                      {listing.rooms}BR/{listing.bathrooms}BA
                    </div>
                  </div>
                </div>

                {/* Save button */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-1 h-6 w-6"
                  onClick={handleSave}
                >
                  {isSaved ? (
                    <HeartIconSolid className="w-4 h-4 text-red-500" />
                  ) : (
                    <HeartIcon className="w-4 h-4 text-gray-400 hover:text-red-500" />
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1 mt-1">
                <MapPinIcon className="w-3 h-3 text-gray-400" />
                <span className="text-xs text-gray-500 line-clamp-1">
                  {getCityString()}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="cursor-pointer border border-gray-200 hover:border-gray-300 transition-colors">
      <CardContent className="p-4">
        <div className="flex gap-4">
          {/* Image */}
          <div className="relative w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden">
            <Image
              src={getImageUrl()}
              alt={listing.title}
              fill
              className="object-cover"
              sizes="96px"
            />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-base line-clamp-2 text-gray-900">
                  {listing.title}
                </h3>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1">
                    <CurrencyDollarIcon className="w-4 h-4 text-green-600" />
                    <span className="font-bold text-primary text-lg">
                      {formatPrice(listing.price)}
                    </span>
                    <span className="text-sm text-gray-500">/month</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-gray-600">
                    <HomeIcon className="w-4 h-4" />
                    {listing.rooms} bedroom{listing.rooms !== 1 ? "s" : ""},{" "}
                    {listing.bathrooms} bath{listing.bathrooms !== 1 ? "s" : ""}
                  </div>
                </div>
              </div>

              {/* Save button */}
              <Button
                variant="ghost"
                size="sm"
                className="p-2"
                onClick={handleSave}
              >
                {isSaved ? (
                  <HeartIconSolid className="w-5 h-5 text-red-500" />
                ) : (
                  <HeartIcon className="w-5 h-5 text-gray-400 hover:text-red-500" />
                )}
              </Button>
            </div>

            <div className="flex items-center gap-2 mt-2">
              <MapPinIcon className="w-4 h-4 text-gray-400" />
              <span className="text-sm text-gray-600">
                {getAddressString()}
              </span>
            </div>

            {listing.availableFrom && (
              <div className="flex items-center gap-2 mt-1">
                <CalendarIcon className="w-4 h-4 text-gray-400" />
                <span className="text-sm text-gray-600">
                  Available {formatDate(listing.availableFrom)}
                  {listing.availableTo &&
                    ` - ${formatDate(listing.availableTo)}`}
                </span>
              </div>
            )}

            {/* Amenities */}
            {listing.amenities && listing.amenities.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {listing.amenities.slice(0, 3).map((amenity, index) => (
                  <Badge key={index} variant="secondary" className="text-xs">
                    {amenity}
                  </Badge>
                ))}
                {listing.amenities.length > 3 && (
                  <Badge variant="outline" className="text-xs">
                    +{listing.amenities.length - 3} more
                  </Badge>
                )}
              </div>
            )}

            {/* Description preview */}
            {listing.description && (
              <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                {listing.description}
              </p>
            )}

            {/* Source Badge */}
            <div className="mt-3">
              <Badge variant="outline" className="text-xs">
                {listing.source}
              </Badge>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
