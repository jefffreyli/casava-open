"use client";
import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { SearchBar } from "@/components/filters/SearchBar";
import { FilterDialog } from "@/components/filters/FilterDialog";
import { ListingTabView } from "@/components/listings/ListingTabView";
import { Footer } from "@/components/layout/Footer";
import { ListingComparison } from "@/components/ListingComparison";
import { ComparisonBar } from "@/components/ComparisonBar";
import { Button } from "@/components/ui/button";
import { BarChart2 } from "lucide-react";
import useListings from "@/hooks/useListings";
import useComparisonStore from "@/hooks/useComparisonStore";
import type { FilterValues, City } from "@/types/filters";

const propertyTypes = ["House", "Apartment", "Condo", "Townhouse"];
const amenities = [
  "Parking",
  "Pool",
  "Gym",
  "Pet Friendly",
  "Washer/Dryer",
  "Dishwasher",
];

export default function Home() {
  const { filteredListings, isLoading, error, filterListings, fetchListings } =
    useListings();

  const { count } = useComparisonStore();

  const [, setIsMobile] = useState<boolean>(false);
  const [showComparison, setShowComparison] = useState<boolean>(false);
  const [location, setLocation] = useState<string>("");
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [guests, setGuests] = useState<number>(0);
  const [filters, setFilters] = useState<FilterValues>({
    city: "Seattle" as City,
    priceMin: 500,
    priceMax: 3000,
    startDate: "",
    endDate: "",
    bedrooms: "",
    bathrooms: "",
    keywords: "",
    propertyType: null,
    amenities: null,
    minPrice: null,
    maxPrice: null,
  });

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };

    // Only run window checks after mounting to avoid SSR errors
    if (isMounted) {
      checkMobile();
      window.addEventListener("resize", checkMobile);
    }

    return () => {
      // Clean up event listener only if it was added
      if (isMounted) {
        window.removeEventListener("resize", checkMobile);
      }
    };
  }, [isMounted]);

  const handleFilterChange = (newFilters: FilterValues) => {
    setFilters(newFilters);
  };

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

  const handleFilterReset = () => {
    const defaultFilters: FilterValues = {
      city: "Seattle" as City,
      priceMin: 500,
      priceMax: 3000,
      startDate: "",
      endDate: "",
      bedrooms: "",
      bathrooms: "",
      keywords: "",
      propertyType: null,
      amenities: null,
      minPrice: null,
      maxPrice: null,
    };
    setFilters(defaultFilters);
    filterListings(defaultFilters, "");
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (filters.priceMin !== 500 || filters.priceMax !== 3000) count++;
    if (filters.bedrooms) count++;
    if (filters.bathrooms) count++;
    return count;
  };

  const handleRefresh = () => {
    fetchListings(true);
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
        <div className="w-full bg-white py-6">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex gap-4 items-start">
              <div className="flex-1">
                <SearchBar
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
                  onSearch={handleSearch}
                />
              </div>

              <div className="flex flex-col gap-2">
                <FilterDialog
                  filters={filters}
                  onFiltersChange={handleFilterChange}
                  onApply={handleFilterApply}
                  onReset={handleFilterReset}
                  activeFilterCount={getActiveFilterCount()}
                  propertyTypes={propertyTypes}
                  amenities={amenities}
                />

                <Button
                  onClick={() => setShowComparison(true)}
                  variant="outline"
                  className="flex items-center gap-2 bg-white rounded-2xl border border-primary/10 hover:border-primary/20 hover:bg-white w-[140px] justify-between transition-colors"
                  disabled={count < 2}
                >
                  <div className="flex items-center gap-2">
                    <BarChart2 className="h-4 w-4" />
                    <span>Compare</span>
                  </div>
                  {isMounted && count > 0 && (
                    <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs">
                      {count}
                    </span>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6">
          {error ? (
            <div className="bg-white p-4 rounded-lg border border-red-300 text-red-600">
              <p>{error}</p>
              <Button
                onClick={handleRefresh}
                className="mt-2"
                variant="outline"
                size="sm"
              >
                Try Again
              </Button>
            </div>
          ) : (
            <ListingTabView
              listings={filteredListings}
              isLoading={isLoading}
              onRefresh={handleRefresh}
            />
          )}
        </div>

        <ComparisonBar onCompare={() => setShowComparison(true)} />
      </main>

      <Footer />
    </div>
  );
}
