// src/components/listings/ListingTabView.tsx

import React from "react";
import { ListingsGrid } from "./ListingGrid";
import { Listing, ListingIntent } from "@/types/listing";
import { useSearchAndFilter } from "@/hooks/useSearchAndFilter";

interface ListingTabViewProps {
  listings: Listing[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function ListingTabView({
  listings,
  isLoading,
  onRefresh,
}: ListingTabViewProps) {
  // 1. All hooks at the top level
  const [activeTab, setActiveTab] = React.useState<ListingIntent | "ALL">(
    "ALL"
  );
  const { filterValues } = useSearchAndFilter();

  // 2. All useMemo hooks next
  const filteredListings = React.useMemo(() => {
    if (activeTab === "ALL") {
      return listings;
    }
    return listings.filter(
      (listing) =>
        listing.feedId === filterValues.feedId && listing.intent === activeTab
    );
  }, [listings, activeTab, filterValues.feedId]);

  const offeringCount = React.useMemo(
    () =>
      listings.filter((listing) => listing.intent === ListingIntent.OFFERING)
        .length,
    [listings]
  );

  const seekingCount = React.useMemo(
    () =>
      listings.filter((listing) => listing.intent === ListingIntent.LOOKING)
        .length,
    [listings]
  );

  // 3. Event handlers
  const handleTabChange = React.useCallback((tab: ListingIntent | "ALL") => {
    setActiveTab(tab);
  }, []);

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex border border-gray-200 rounded-xl overflow-hidden">
        <button
          className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
            activeTab === "ALL"
              ? "bg-gray-100 text-primary border-b-2 border-primary"
              : "bg-white text-gray-600 hover:bg-gray-50"
          }`}
          onClick={() => handleTabChange("ALL")}
          aria-label="View all listings"
        >
          All Listings
          <span className="ml-2 bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full text-xs">
            {listings.length}
          </span>
        </button>

        <button
          className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
            activeTab === ListingIntent.OFFERING
              ? "bg-gray-100 text-primary border-b-2 border-primary"
              : "bg-white text-gray-600 hover:bg-gray-50"
          }`}
          onClick={() => handleTabChange(ListingIntent.OFFERING)}
          aria-label="View housing offerings"
        >
          Offerings
          <span className="ml-2 bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full text-xs">
            {offeringCount}
          </span>
        </button>

        <button
          className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
            activeTab === ListingIntent.LOOKING
              ? "bg-gray-100 text-primary border-b-2 border-primary"
              : "bg-white text-gray-600 hover:bg-gray-50"
          }`}
          onClick={() => handleTabChange(ListingIntent.LOOKING)}
          aria-label="View housing seekers"
        >
          Seekers
          <span className="ml-2 bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full text-xs">
            {seekingCount}
          </span>
        </button>
      </div>

      {/* Conditional explainer text */}
      {activeTab === ListingIntent.LOOKING && (
        <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg mb-4">
          <h3 className="text-lg font-semibold text-blue-800 mb-2">
            Housing Seekers
          </h3>
          <p className="text-blue-700">
            This tab shows people who are looking for housing. They&apos;ve
            posted with specific needs, preferences, and budgets. If you have a
            place that matches what they&apos;re looking for, you can reach out
            to them directly.
          </p>
        </div>
      )}

      {activeTab === ListingIntent.OFFERING && (
        <div className="bg-green-50 border border-green-200 p-4 rounded-lg mb-4">
          <h3 className="text-lg font-semibold text-green-800 mb-2">
            Housing Offerings
          </h3>
          <p className="text-green-700">
            This tab shows available housing options. These are apartments,
            rooms, and sublets that are currently on the market. Browse through
            to find your perfect match.
          </p>
        </div>
      )}

      {/* Listings Grid */}
      <ListingsGrid
        listings={filteredListings}
        isLoading={isLoading}
        hasMore={false}
        sortBy="newest"
        onSortByChange={() => {}}
      />
    </div>
  );
}
