"use client";
import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ListingComparison } from "@/components/ListingComparison";
import { SearchSection } from "@/components/explore/SearchSection";
import { MainContent } from "@/components/explore/MainContent";
import useListings from "@/hooks/useListings";
import useComparisonStore from "@/hooks/useComparisonStore";
import { useSearchState } from "@/hooks/useSearchState";
import type { FilterValues } from "@/types/filters";

export default function ExplorePage() {
  const { filteredListings, isLoading, error, filterListings, fetchListings } =
    useListings();
  const { count } = useComparisonStore();
  const [showComparison, setShowComparison] = useState<boolean>(false);
  const [isMounted, setIsMounted] = useState(false);

  const {
    location,
    setLocation,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    guests,
    setGuests,
    filters,
    setFilters,
    handleFilterChange,
    handleFilterReset,
    getActiveFilterCount,
  } = useSearchState();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleSearch = () => {
    const searchFilters: FilterValues = {
      ...filters,
      city: location || filters.city,
      startDate: startDate?.toISOString() || filters.startDate,
      endDate: endDate?.toISOString() || filters.endDate,
    };
    filterListings(searchFilters, location);
  };

  const handleFilterApply = () => {
    filterListings(filters, location);
  };

  if (showComparison) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow bg-gray-50">
          <ListingComparison onClose={() => setShowComparison(false)} />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow bg-gray-50">
        <SearchSection
          location={location}
          onLocationChange={setLocation}
          startDate={startDate}
          endDate={endDate}
          onDateChange={(start, end) => {
            setStartDate(start);
            setEndDate(end);
          }}
          guests={guests}
          onGuestsChange={setGuests}
          filters={filters}
          onFiltersChange={handleFilterChange}
          onFilterApply={handleFilterApply}
          onFilterReset={handleFilterReset}
          activeFilterCount={getActiveFilterCount()}
          onSearch={handleSearch}
          onCompareClick={() => setShowComparison(true)}
          comparisonCount={count}
          isMounted={isMounted}
        />

        <MainContent
          listings={filteredListings}
          isLoading={isLoading}
          error={error}
          onRefresh={() => fetchListings(true)}
          onCompareClick={() => setShowComparison(true)}
        />
      </main>
      <Footer />
    </div>
  );
}
