import React from "react";
import Image from "next/image";
import { Listing } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import { FacebookLogo } from "@phosphor-icons/react";
import { Bell } from "@phosphor-icons/react/dist/ssr";

interface ListingCardProps {
  listing: Listing;
}

export function ListingCard({ listing }: ListingCardProps) {
  // The listing data is now structured to match the JSON
  const {
    price,
    price_negotiable,
    location,
    available_from,
    available_until,
    post_url,
    image_url,
    property_type,
    bedrooms,
    bathrooms,
    gender_preference,
    utilities_included,
    parking,
    post_time,
    description,
  } = listing;

  // Format price display
  const formattedPrice =
    typeof price === "number" ? `$${price.toLocaleString()}` : price;

  // Format the post ID for display
  const postId = "UzpfSTEzNTc5OTMyODY6Vks6OTEyNzUzMDc2NzM3Mzc5Mw==";
  const shortPostId =
    postId.substring(0, 12) + "..." + postId.substring(postId.length - 8);

  return (
    <a
      href={post_url}
      target="_blank"
      rel="noopener noreferrer"
      className="block h-full"
    >
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden transition-all duration-300 h-full flex flex-col">
        {/* Image container with fixed height and horizontal aspect ratio */}
        <div className="relative w-full h-48 bg-gray-100">
          {image_url ? (
            <Image
              src={image_url}
              alt={property_type}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 600px) 50vw, 28vw"
              className="object-cover"
              onError={(e) => {
                // Handle image load errors by fallback to placeholder
                const target = e.target as HTMLImageElement;
                target.onerror = null; // Prevent infinite loop
                target.src = "https://placehold.co/600x400?text=No+Image";
              }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
              <span className="text-gray-400">No image</span>
            </div>
          )}

          {/* Clickable hand icon at the bottom right */}
          <div className="absolute bottom-4 right-4">
            <div className="bg-white/90 h-8 w-8 rounded-full flex items-center justify-center">
              <span className="text-lg">
                <Bell />
              </span>
            </div>
          </div>
        </div>

        {/* Content section */}
        <div className="p-4 flex-grow flex flex-col">
          {/* Price */}
          <div className="flex items-center text-gray-600 text-sm mb-1">
            <span>{formattedPrice}</span>
            <span className="mx-1">·</span>
            <span>{gender_preference}</span>
          </div>

          {/* Title - Use the property type information from JSON */}
          <h3 className="text-xl font-bold text-gray-900 mb-1">
            {property_type.includes("bedroom")
              ? property_type
              : `${bedrooms} Bed/${bathrooms} Bath in ${
                  location.split(",")[0]
                }`}
          </h3>

          {/* Address/ID */}
          <div className="text-gray-500 text-sm mb-2">{shortPostId}</div>

          {/* Available dates */}
          <div className="text-gray-500 text-sm mb-3">
            {available_from} to {available_until}
          </div>

          {/* Utilities included and parking info */}
          {(utilities_included || parking) && (
            <div className="text-gray-600 text-sm mb-3">
              {utilities_included && <span>Utilities included</span>}
              {utilities_included && parking && <span> · </span>}
              {parking && <span>{parking}</span>}
            </div>
          )}

          {/* Push bottom section to bottom using flex */}
          <div className="mt-auto">
            {/* Bottom section with verification badge and action button */}
            <div className="flex justify-between items-center">
              <div className="bg-primary/10 border border-primary text-primary px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                <FacebookLogo size={14} weight="fill" />
                <span>Facebook listing</span>
              </div>

              <button className="bg-white rounded-full h-8 w-8 duration-200 ease-in-out hover:translate-x-1 flex items-center justify-center border border-gray-200">
                <ArrowRight className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </a>
  );
}
