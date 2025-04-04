import React from "react";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { ArrowSquareOut, Link } from "@phosphor-icons/react/dist/ssr";

interface ListingDetailsProps {
  listing: Listing;
  onClose: () => void;
}

export function ListingDetails({ listing, onClose }: ListingDetailsProps) {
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
  } = listing;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 overflow-hidden">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-bold text-primary">Listing Details</h3>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left column */}
        <div>
          <h4 className="text-lg font-semibold mb-3">Property Information</h4>

          <div className="space-y-4">
            {/* Basic Info */}
            <div className="flex items-start space-x-3">
              <Home className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Property Type</h5>
                <p className="text-gray-600">{property_type}</p>
                {(bedrooms || bathrooms) && (
                  <p className="text-gray-600">
                    {bedrooms &&
                      `${bedrooms} ${bedrooms === 1 ? "Bedroom" : "Bedrooms"}`}
                    {bedrooms && bathrooms && " · "}
                    {bathrooms &&
                      `${bathrooms} ${
                        bathrooms === 1 ? "Bathroom" : "Bathrooms"
                      }`}
                  </p>
                )}
              </div>
            </div>

            {/* Location */}
            <div className="flex items-start space-x-3">
              <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Location</h5>
                <p className="text-gray-600">{location}</p>
              </div>
            </div>

            {/* Availability */}
            <div className="flex items-start space-x-3">
              <Calendar className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Availability</h5>
                <p className="text-gray-600">
                  From {available_from} to {available_until}
                </p>
              </div>
            </div>

            {/* Pricing */}
            <div className="flex items-start space-x-3">
              <CircleDollarSign className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Pricing</h5>
                <p className="text-gray-600">
                  {typeof price === "number"
                    ? `$${price.toLocaleString()}`
                    : price}
                  {price_negotiable && " (Negotiable)"}
                </p>
                {security_deposit && security_deposit !== "Not specified" && (
                  <p className="text-gray-600">
                    Security Deposit: {security_deposit}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div>
          <h4 className="text-lg font-semibold mb-3">Additional Information</h4>

          <div className="space-y-4">
            {/* Gender Preference */}
            {gender_preference && gender_preference !== "Not specified" && (
              <div className="flex items-start space-x-3">
                <User className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Gender Preference</h5>
                  <p className="text-gray-600">{gender_preference}</p>
                </div>
              </div>
            )}

            {/* Utilities & Parking */}
            <div className="flex items-start space-x-3">
              <Car className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Amenities</h5>
                <p className="text-gray-600">
                  {utilities_included && utilities_included !== "Not specified"
                    ? typeof utilities_included === "string"
                      ? utilities_included
                      : "Utilities included"
                    : "Utilities not included"}
                </p>
                <p className="text-gray-600">
                  {parking && parking !== "Not specified"
                    ? typeof parking === "string"
                      ? parking
                      : "Parking available"
                    : "No parking information"}
                </p>
              </div>
            </div>

            {/* Contact Info */}
            {contact_info && contact_info !== "Not specified" && (
              <div className="flex items-start space-x-3">
                <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Contact Information</h5>
                  <p className="text-gray-600">{contact_info}</p>
                </div>
              </div>
            )}

            {/* Posted By */}
            {user_name && (
              <div className="flex items-start space-x-3">
                <User className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Posted By</h5>
                  <p className="text-gray-600">{user_name}</p>
                  <p className="text-gray-400 text-xs">
                    {post_time ? formatDate(post_time) : "Date not specified"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      {description && (
        <div className="mt-6">
          <h4 className="text-lg font-semibold mb-2">Description</h4>
          <p className="text-gray-600 whitespace-pre-line">{description}</p>
        </div>
      )}

      {/* Action button */}
      <div className="mt-6 flex justify-center">
        <a href={post_url} target="_blank" rel="noopener noreferrer">
          <Button
            variant="default"
            className="w-full md:w-auto flex items-center justify-center gap-2"
          >
            Visit Original Listing <ArrowSquareOut className="h-4 w-4" />
          </Button>
        </a>
      </div>
    </div>
  );
}
