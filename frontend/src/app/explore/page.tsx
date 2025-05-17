"use client";
import React, { useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ListingComparison } from "@/components/ListingComparison";
import { SearchSection } from "@/components/explore/SearchSection";
import { MainContent } from "@/components/explore/MainContent";
import useListings from "@/hooks/useListings";
import useComparisonStore from "@/hooks/useComparisonStore";
// import { useSearchState } from "@/hooks/useSearchAndFilter";

export default function Explore() {
  // const { filteredListings, isLoading, error, filterListings, fetchListings } =
  // useListings();
  const { count } = useComparisonStore();
  const [showComparison, setShowComparison] = useState<boolean>(false);

  // const {
  //   location,
  //   setLocation,
  //   guests,
  //   setGuests,
  //   filters,
  //   handleFilterChange,
  //   handleFilterReset,
  //   getActiveFilterCount,
  // } = useSearchState();

  // const handleSearch = () => {
  //   filterListings(filters, location);
  // };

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
        {/* <SearchSection
          // location={location}
          // onLocationChange={setLocation}
          // guests={guests}
          // onGuestsChange={setGuests}
          // filters={filters}
          // onFilterChange={handleFilterChange}
          // onFilterReset={handleFilterReset}
          // activeFilterCount={getActiveFilterCount()}
          // onSearch={handleSearch}
          location={""}
          onLocationChange={() => {}}
          guests={0}
          onGuestsChange={() => {}}
          onFilterChange={() => {}}
          onFilterReset={() => {}}
          onSearch={() => {}}
          onCompareClick={() => setShowComparison(true)}
          comparisonCount={count}
        /> */}

        <MainContent
          // listings={filteredListings}
          // isLoading={isLoading}
          // error={error}
          // onRefresh={() => fetchListings(true)}
          listings={[]}
          isLoading={false}
          error={null}
          onRefresh={() => {}}
          onCompareClick={() => setShowComparison(true)}
        />
      </main>
      <Footer />
    </div>
  );
}
