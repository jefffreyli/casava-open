import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatDate } from "@/lib/utils";
import { Listing, ListingSource } from "@/types";
import Image from "next/image";
import { X, Check, ArrowLeft, Share2 } from "lucide-react";
import useListings from "@/hooks/useListings";
import { PlusCircle } from "@phosphor-icons/react/dist/ssr";
import useComparisonStore from "@/hooks/useComparisonStore";

export interface ListingComparisonProps {
  onClose?: () => void;
  selectedListings?: Listing[];
  standalonePage?: boolean;
}

export const ListingComparison: React.FC<ListingComparisonProps> = ({
  onClose,
  selectedListings: propListings,
  standalonePage = false,
}) => {
  // Get listings from the custom hook (which uses cached data)
  const { listings } = useListings();
  const { selectedListings: storeListings } = useComparisonStore();

  // State for selected listings
  const [selectedListings, setSelectedListings] = useState<Listing[]>([]);
  const [showSelectionView, setShowSelectionView] = useState(true);
  const [highlightDifferences, setHighlightDifferences] = useState(true);

  // Initialize listings from props or store
  useEffect(() => {
    if (propListings && propListings.length > 0) {
      setSelectedListings(propListings);
      setShowSelectionView(false);
    } else if (storeListings.length > 0) {
      setSelectedListings(storeListings);
      setShowSelectionView(false);
    }
  }, [propListings, storeListings]);

  // Filter options
  const [filterPrice, setFilterPrice] = useState({ min: 0, max: 5000 });
  const [filterBedrooms, setFilterBedrooms] = useState("");
  const [filterBathrooms, setFilterBathrooms] = useState("");
  const [isFilterApplied, setIsFilterApplied] = useState(false);

  // Filtered listings
  const [filteredListings, setFilteredListings] = useState<Listing[]>(listings);

  // Update filtered listings when the main listings change
  useEffect(() => {
    setFilteredListings(listings);
  }, [listings]);

  // Apply filters to listings
  const applyFilters = () => {
    const filtered = listings.filter((listing) => {
      // Price filter
      const price = typeof listing.price === "number" ? listing.price : 0;
      if (price < filterPrice.min || price > filterPrice.max) return false;

      // Bedrooms filter
      if (filterBedrooms && listing.bedrooms !== undefined) {
        if (filterBedrooms === "4+") {
          if (listing.bedrooms < 4) return false;
        } else {
          if (listing.bedrooms.toString() !== filterBedrooms) return false;
        }
      }

      // Bathrooms filter
      if (filterBathrooms && listing.bathrooms !== undefined) {
        if (filterBathrooms === "2+") {
          if (listing.bathrooms < 2) return false;
        } else if (listing.bathrooms.toString() !== filterBathrooms) {
          return false;
        }
      }

      return true;
    });

    setFilteredListings(filtered);
    setIsFilterApplied(true);
  };

  // Reset filters
  const resetFilters = () => {
    setFilterPrice({ min: 0, max: 5000 });
    setFilterBedrooms("");
    setFilterBathrooms("");
    setFilteredListings(listings);
    setIsFilterApplied(false);
  };

  // Function to toggle a listing selection
  const toggleListingSelection = (listing: Listing) => {
    if (selectedListings.some((item) => item.id === listing.id)) {
      setSelectedListings(
        selectedListings.filter((item) => item.id !== listing.id)
      );
    } else {
      // Limit to maximum of 3 listings for comparison
      if (selectedListings.length < 3) {
        setSelectedListings([...selectedListings, listing]);
      }
    }
  };

  // Function to check if a value differs across selected listings
  const isDifferent = (key: keyof Listing) => {
    if (selectedListings.length < 2 || !highlightDifferences) return false;

    // Special handling for price since it can be string or number
    if (key === "price") {
      const prices = selectedListings.map((listing) =>
        typeof listing.price === "number" ? listing.price : 0
      );
      return !prices.every((price) => price === prices[0]);
    }

    // Special handling for complex properties
    if (key === "image_url" || key === "attachments" || key === "description") {
      return false;
    }

    const values = selectedListings.map((listing) => listing[key]);
    return !values.every(
      (val) => JSON.stringify(val) === JSON.stringify(values[0])
    );
  };

  // Render a property row in the comparison table
  const renderPropertyRow = (
    label: string,
    property: keyof Listing,
    formatter?: (value: unknown) => React.ReactNode
  ) => {
    return (
      <tr className={isDifferent(property) ? "bg-amber-50" : ""}>
        <td className="px-4 py-3 font-medium border-r bg-gray-50">{label}</td>
        {selectedListings.map((listing) => {
          const value = listing[property];
          let displayValue: React.ReactNode = "Not specified";

          // Handle complex types and ensure we return ReactNode
          if (value !== undefined && value !== null) {
            // Handle attachments array
            if (property === "attachments" && Array.isArray(value)) {
              displayValue = `${value.length} attachments`;
            }
            // Handle image_url which can be string or array
            else if (property === "image_url") {
              if (Array.isArray(value)) {
                displayValue = `${value.length} images`;
              } else if (typeof value === "string") {
                displayValue = "1 image";
              }
            }
            // Handle custom formatting if provided
            else if (formatter) {
              displayValue = formatter(value);
            }
            // Handle utilities_included
            else if (property === "utilities_included") {
              displayValue =
                value === true
                  ? "Included"
                  : value === false
                  ? "Not included"
                  : typeof value === "string"
                  ? value
                  : "Not specified";
            }
            // Handle parking
            else if (property === "parking") {
              displayValue =
                value === true
                  ? "Available"
                  : value === false
                  ? "Not available"
                  : typeof value === "string"
                  ? value
                  : "Not specified";
            }
            // Handle source
            else if (property === "source") {
              displayValue = value === "facebook" ? "Facebook" : "Craigslist";
            }
            // Handle primitive types
            else if (
              typeof value === "string" ||
              typeof value === "number" ||
              typeof value === "boolean"
            ) {
              displayValue = String(value);
            }
          }

          return (
            <td
              key={`${listing.id}-${String(property)}`}
              className="px-4 py-3 border-r text-sm"
            >
              {displayValue}
            </td>
          );
        })}
      </tr>
    );
  };

  // Selection screen
  if (showSelectionView) {
    return (
      <div className="container max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-2xl font-bold mb-2 text-primary">
                Compare Listings
              </h1>
              <p className="text-gray-600">
                Select up to 3 listings to compare side by side. This helps you
                make a more informed decision.
              </p>
            </div>

            {onClose && (
              <Button
                onClick={onClose}
                variant="outline"
                className="h-10 w-10 p-0 rounded-full"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Filter controls */}
          <div className="mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Price Range
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  value={filterPrice.min}
                  onChange={(e) =>
                    setFilterPrice({
                      ...filterPrice,
                      min: parseInt(e.target.value) || 0,
                    })
                  }
                  className="w-full p-2 border rounded-md text-sm"
                  placeholder="Min"
                />
                <span>-</span>
                <input
                  type="number"
                  value={filterPrice.max}
                  onChange={(e) =>
                    setFilterPrice({
                      ...filterPrice,
                      max: parseInt(e.target.value) || 0,
                    })
                  }
                  className="w-full p-2 border rounded-md text-sm"
                  placeholder="Max"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Bedrooms</label>
              <select
                value={filterBedrooms}
                onChange={(e) => setFilterBedrooms(e.target.value)}
                className="w-full p-2 border rounded-md text-sm"
              >
                <option value="">Any</option>
                <option value="1">1</option>
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4+">4+</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Bathrooms
              </label>
              <select
                value={filterBathrooms}
                onChange={(e) => setFilterBathrooms(e.target.value)}
                className="w-full p-2 border rounded-md text-sm"
              >
                <option value="">Any</option>
                <option value="1">1</option>
                <option value="1.5">1.5</option>
                <option value="2">2</option>
                <option value="2+">2+</option>
              </select>
            </div>

            <div className="flex items-end space-x-2">
              <Button onClick={applyFilters} className="flex-1">
                Apply Filters
              </Button>
              <Button
                onClick={resetFilters}
                variant="outline"
                className="flex-1"
              >
                Reset
              </Button>
            </div>
          </div>

          {/* Selected listings count */}
          <div className="flex justify-between items-center mb-4">
            <div className="text-gray-700">
              {isFilterApplied ? (
                <span>Showing {filteredListings.length} filtered listings</span>
              ) : (
                <span>Showing all {listings.length} listings</span>
              )}
            </div>
            <div className="flex items-center">
              <span className="mr-2 text-gray-700">
                Selected: {selectedListings.length}/3
              </span>
              {selectedListings.length >= 2 && (
                <Button
                  onClick={() => setShowSelectionView(false)}
                  className="bg-primary hover:bg-primary-dark"
                >
                  Compare Selected
                </Button>
              )}
            </div>
          </div>

          {/* Listing cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredListings.map((listing) => {
              const isSelected = selectedListings.some(
                (item) => item.id === listing.id
              );
              const isFromCraigslist =
                listing.source === ListingSource.CRAIGSLIST;

              return (
                <div
                  key={listing.id}
                  className={`border rounded-xl overflow-hidden transition-all ${
                    isSelected
                      ? "ring-2 ring-primary border-primary"
                      : "border-gray-200"
                  }`}
                >
                  {/* Image or placeholder */}
                  <div className="relative h-40 bg-gray-100">
                    {Array.isArray(listing.image_url) &&
                    listing.image_url.length > 0 ? (
                      <Image
                        src={listing.image_url[0]}
                        alt={listing.property_type}
                        width={400}
                        height={300}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-200">
                        <span className="text-gray-400">No image</span>
                      </div>
                    )}

                    {/* Source badge */}
                    <div className="absolute top-2 left-2">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-bold ${
                          isFromCraigslist
                            ? "bg-purple-100 text-purple-700 border border-purple-300"
                            : "bg-blue-100 text-blue-700 border border-blue-300"
                        }`}
                      >
                        {isFromCraigslist ? "Craigslist" : "Facebook"}
                      </span>
                    </div>

                    {/* Select button */}
                    <div className="absolute top-2 right-2">
                      <Button
                        onClick={() => toggleListingSelection(listing)}
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        className={`h-8 w-8 p-0 rounded-full flex items-center justify-center ${
                          isSelected ? "bg-primary text-white" : "bg-white/80"
                        }`}
                      >
                        {isSelected ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <PlusCircle className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <div className="flex justify-between mb-1">
                      <span className="font-bold text-primary">
                        {typeof listing.price === "number"
                          ? `$${listing.price.toLocaleString()}`
                          : listing.price}
                      </span>
                      <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                        {formatDate(listing.post_time)}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 mb-1">
                      {listing.title || listing.property_type}
                    </h3>

                    <div className="text-gray-600 text-sm">
                      <p>{listing.location}</p>
                      <p className="mt-1">
                        {listing.bedrooms !== undefined &&
                          `${listing.bedrooms} ${
                            listing.bedrooms === 1 ? "Bed" : "Beds"
                          }`}
                        {listing.bedrooms !== undefined &&
                          listing.bathrooms !== undefined &&
                          " · "}
                        {listing.bathrooms !== undefined &&
                          `${listing.bathrooms} ${
                            listing.bathrooms === 1 ? "Bath" : "Baths"
                          }`}
                      </p>
                      <p className="mt-1">
                        {formatDate(listing.available_from)} to{" "}
                        {formatDate(listing.available_until)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Comparison view
  return (
    <div className="container max-w-7xl mx-auto px-4 py-8">
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        {/* Header with controls */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-primary mb-1">
              Listing Comparison
            </h1>
            <p className="text-gray-600">
              Comparing {selectedListings.length} listings side by side
            </p>
          </div>

          <div className="flex space-x-4 items-center">
            <div className="flex items-center space-x-2">
              <Switch
                checked={highlightDifferences}
                onCheckedChange={setHighlightDifferences}
                id="highlight-differences"
              />
              <label htmlFor="highlight-differences" className="text-sm">
                Highlight differences
              </label>
            </div>

            <Button
              onClick={() => {
                if (onClose && standalonePage) {
                  onClose();
                } else {
                  setShowSelectionView(true);
                }
              }}
              variant="outline"
              className="flex items-center"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              {standalonePage ? "Back to listings" : "Back to selection"}
            </Button>
          </div>
        </div>

        {/* Comparison table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="p-4 bg-gray-50 border"></th>
                {selectedListings.map((listing) => (
                  <th
                    key={listing.id}
                    className="p-4 bg-primary-light/10 border-r last:border-r-0 text-center"
                  >
                    <div className="flex justify-center mb-2">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-bold ${
                          listing.source === ListingSource.CRAIGSLIST
                            ? "bg-purple-100 text-purple-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {listing.source === ListingSource.CRAIGSLIST
                          ? "Craigslist"
                          : "Facebook"}
                      </span>
                    </div>
                    <div className="font-bold text-lg text-primary">
                      {typeof listing.price === "number"
                        ? `$${listing.price.toLocaleString()}`
                        : listing.price}
                    </div>
                    <div className="text-sm font-medium">
                      {listing.title || listing.property_type}
                    </div>

                    {/* Thumbnail */}
                    <div className="mt-3 h-24 bg-gray-100 rounded overflow-hidden mx-auto w-36">
                      {Array.isArray(listing.image_url) &&
                      listing.image_url.length > 0 ? (
                        <Image
                          src={listing.image_url[0]}
                          alt={listing.property_type}
                          width={144}
                          height={96}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-gray-400 text-xs">
                            No image
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Remove button */}
                    {!standalonePage && (
                      <Button
                        onClick={() => {
                          setSelectedListings(
                            selectedListings.filter(
                              (item) => item.id !== listing.id
                            )
                          );
                          if (selectedListings.length <= 2) {
                            setShowSelectionView(true);
                          }
                        }}
                        variant="ghost"
                        size="sm"
                        className="mt-2 text-gray-500 hover:text-red-500"
                      >
                        <X className="h-3 w-3 mr-1" /> Remove
                      </Button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {/* Basic Information */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Basic Information
                </td>
              </tr>

              {renderPropertyRow("Property Type", "property_type")}
              {renderPropertyRow("Location", "location")}
              {renderPropertyRow("Bedrooms", "bedrooms")}
              {renderPropertyRow("Bathrooms", "bathrooms")}

              {/* Availability */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Availability
                </td>
              </tr>

              {renderPropertyRow("Available From", "available_from", (date) =>
                typeof date === "string" ? formatDate(date) : ""
              )}
              {renderPropertyRow("Available Until", "available_until", (date) =>
                typeof date === "string" ? formatDate(date) : ""
              )}

              {/* Pricing */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Pricing
                </td>
              </tr>

              {renderPropertyRow("Price", "price")}
              {renderPropertyRow("Negotiable", "price_negotiable", (value) =>
                value ? "Yes" : "No"
              )}
              {renderPropertyRow("Security Deposit", "security_deposit")}

              {/* Amenities */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Amenities
                </td>
              </tr>

              {renderPropertyRow("Utilities", "utilities_included")}
              {renderPropertyRow("Parking", "parking")}

              {/* Posting Information */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Posting Information
                </td>
              </tr>

              {renderPropertyRow("Posted By", "user_name")}
              {renderPropertyRow("Posted On", "post_time", (date) =>
                typeof date === "string" ? formatDate(date) : ""
              )}
              {renderPropertyRow("Source", "source")}

              {/* Actions */}
              <tr>
                <td
                  colSpan={selectedListings.length + 1}
                  className="px-4 py-2 font-bold text-primary bg-gray-50 border"
                >
                  Actions
                </td>
              </tr>

              <tr>
                <td className="px-4 py-3 font-medium border-r bg-gray-50">
                  View Listing
                </td>
                {selectedListings.map((listing) => (
                  <td
                    key={`${listing.id}-action`}
                    className="px-4 py-3 border-r text-center"
                  >
                    <Button
                      onClick={() => window.open(listing.post_url, "_blank")}
                      size="sm"
                      className="bg-primary text-white"
                    >
                      <Share2 className="h-3 w-3 mr-1" /> Open
                    </Button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ListingComparison;
