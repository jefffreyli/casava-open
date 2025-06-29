import React from "react";
import { Listing } from "@/types";
import { Button } from "@/components/ui/button";
import {
  CalendarIcon,
  CurrencyDollarIcon,
  HomeIcon,
  MapPinIcon,
  ChatBubbleLeftIcon,
  TruckIcon,
  UserIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { formatDate } from "@/lib/utils";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";

interface ListingDetailsProps {
  listing: Listing;
  onClose: () => void;
}

export function ListingDetails({ listing, onClose }: ListingDetailsProps) {
  const {
    price,
    priceNegotiable,
    address,
    availableFrom,
    availableTo,
    postUrl,
    rooms,
    bathrooms,
    genderPreference,
    utilitiesIncluded,
    parking,
    postTime,
    description,
    contactInfo,
    securityDeposit,
    userName,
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
          <XMarkIcon className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left column */}
        <div>
          <h4 className="text-lg font-semibold mb-3">Property Information</h4>

          <div className="space-y-4">
            {/* Basic Info */}
            <div className="flex items-start space-x-3">
              <HomeIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Property Type</h5>
                <p className="text-gray-600">{rooms}</p>
                {(rooms || bathrooms) && (
                  <p className="text-gray-600">
                    {rooms &&
                      `${rooms} ${rooms === 1 ? "Bedroom" : "Bedrooms"}`}
                    {rooms && bathrooms && " · "}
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
              <MapPinIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Location</h5>
                <p className="text-gray-600">
                  {address.street}, {address.city}, {address.state}{" "}
                  {address.postalCode}
                </p>
              </div>
            </div>

            {/* Availability */}
            <div className="flex items-start space-x-3">
              <CalendarIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Availability</h5>
                <p className="text-gray-600">
                  From {availableFrom} to {availableTo}
                </p>
              </div>
            </div>

            {/* Pricing */}
            <div className="flex items-start space-x-3">
              <CurrencyDollarIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Pricing</h5>
                <p className="text-gray-600">
                  {typeof price === "string" && !price.startsWith("$")
                    ? `$${
                        parseFloat(
                          price.replace(/[^0-9.-]+/g, "")
                        ).toLocaleString() || price
                      }`
                    : price}
                  {priceNegotiable && " (Negotiable)"}
                </p>
                {securityDeposit && securityDeposit !== "Not specified" && (
                  <p className="text-gray-600">
                    Security Deposit: {securityDeposit}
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
            {genderPreference && genderPreference !== "Not specified" && (
              <div className="flex items-start space-x-3">
                <UserIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Gender Preference</h5>
                  <p className="text-gray-600">{genderPreference}</p>
                </div>
              </div>
            )}

            {/* Utilities & Parking */}
            <div className="flex items-start space-x-3">
              <TruckIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <h5 className="font-medium">Amenities</h5>
                <p className="text-gray-600">
                  {utilitiesIncluded && utilitiesIncluded !== "Not specified"
                    ? typeof utilitiesIncluded === "string"
                      ? utilitiesIncluded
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
            {contactInfo && contactInfo !== "Not specified" && (
              <div className="flex items-start space-x-3">
                <ChatBubbleLeftIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Contact Information</h5>
                  <p className="text-gray-600">{contactInfo}</p>
                </div>
              </div>
            )}

            {/* Posted By */}
            {userName && (
              <div className="flex items-start space-x-3">
                <UserIcon className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-medium">Posted By</h5>
                  <p className="text-gray-600">{userName}</p>
                  <p className="text-gray-400 text-xs">
                    {postTime ? formatDate(postTime) : "Date not specified"}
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
        <a href={postUrl} target="_blank" rel="noopener noreferrer">
          <Button
            variant="default"
            className="w-full md:w-auto flex items-center justify-center gap-2"
          >
            Visit Original Listing{" "}
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
          </Button>
        </a>
      </div>
    </div>
  );
}
