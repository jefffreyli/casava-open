import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { CityFilter } from "./CityFilter";
import { PriceFilter } from "./PriceFilter";
import { DateFilter } from "./DateFilter";
import { RoomFilter } from "./RoomFilter";
import { KeywordFilter } from "./KeywordFilters";
import { IntentFilter } from "./IntentFilter";
import { FilterValues, City, ListingIntent } from "@/types";

interface FiltersProps {
  onFilterChange: (filters: FilterValues) => void;
  isMobile?: boolean;
}

const defaultFilters: FilterValues = {
  city: "Seattle",
  priceMin: 500,
  priceMax: 3000,
  startDate: "",
  endDate: "",
  bedrooms: "",
  bathrooms: "",
  keywords: "",
  intent: undefined, // No default intent filter
};

export function Filters({ onFilterChange, isMobile = false }: FiltersProps) {
  const [filters, setFilters] = useState<FilterValues>(defaultFilters);
  const [isOpen, setIsOpen] = useState(false);
  const [filterCount, setFilterCount] = useState(1); // Start with 1 for the default city

  const handleCityChange = (city: City) => {
    setFilters((prev) => ({ ...prev, city }));
    updateFilterCount({ ...filters, city });
  };

  const handlePriceChange = (priceMin: number, maxPrice: number) => {
    setFilters((prev) => ({ ...prev, priceMin, priceMax: maxPrice }));
    updateFilterCount({ ...filters, priceMin, priceMax: maxPrice });
  };

  const handleDateChange = (startDate: string, endDate: string) => {
    setFilters((prev) => ({ ...prev, startDate, endDate }));
    updateFilterCount({ ...filters, startDate, endDate });
  };

  const handleRoomChange = (type: "bedrooms" | "bathrooms", value: string) => {
    setFilters((prev) => ({ ...prev, [type]: value }));
    updateFilterCount({ ...filters, [type]: value });
  };

  const handleKeywordChange = (keywords: string) => {
    setFilters((prev) => ({ ...prev, keywords }));
    updateFilterCount({ ...filters, keywords });
  };

  // New handler for intent filter
  const handleIntentChange = (intent: ListingIntent | undefined) => {
    setFilters((prev) => ({ ...prev, intent }));
    updateFilterCount({ ...filters, intent });
  };

  const updateFilterCount = (newFilters: FilterValues) => {
    let count = 0;

    // Count city
    if (newFilters.city) count++;

    // Count price (if different from default)
    if (
      newFilters.priceMin !== defaultFilters.priceMin ||
      newFilters.priceMax !== defaultFilters.priceMax
    ) {
      count++;
    }

    // Count dates
    if (newFilters.startDate && newFilters.endDate) count++;

    // Count rooms
    if (newFilters.bedrooms) count++;
    if (newFilters.bathrooms) count++;

    // Count keywords
    if (newFilters.keywords) count++;

    // Count intent
    if (newFilters.intent) count++;

    setFilterCount(count);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onFilterChange(filters);
    if (isMobile) setIsOpen(false);
  };

  const handleReset = () => {
    setFilters(defaultFilters);
    setFilterCount(1);
    onFilterChange(defaultFilters);
  };

  // Mobile view using Sheet component
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="default"
            className="w-full mb-2 text-white font-bold bg-black rounded-xl"
            size="default"
          >
            Filters{" "}
            {filterCount > 0 && (
              <span className="ml-2 bg-white text-primary pb-2 rounded-full w-5 h-5 flex items-center justify-center text-xs">
                {filterCount}
              </span>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-full sm:max-w-md overflow-y-auto border-r-4 border-primary"
        >
          <div className="p-3 bg-primary text-white rounded-xl mb-4">
            <h2 className="text-xl font-extrabold">Find Your Perfect Match</h2>
            <p className="text-sm opacity-80">
              Use the filters below to narrow your search
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* New Intent Filter */}
            <IntentFilter
              selectedIntent={filters.intent}
              onChange={handleIntentChange}
            />

            <CityFilter
              selectedCity={filters.city}
              onChange={handleCityChange}
            />
            <PriceFilter
              minPrice={filters.priceMin}
              maxPrice={filters.priceMax}
              onChange={handlePriceChange}
            />
            <DateFilter
              startDate={filters.startDate}
              endDate={filters.endDate}
              onChange={handleDateChange}
            />
            <RoomFilter
              selectedBedrooms={filters.bedrooms}
              selectedBathrooms={filters.bathrooms}
              onChange={handleRoomChange}
            />
            <KeywordFilter
              keywords={filters.keywords}
              onChange={handleKeywordChange}
            />
            <div className="flex gap-2 mt-4">
              <Button
                type="submit"
                className="flex-1 text-sm font-bold"
                size="default"
              >
                Apply Filters
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 text-sm font-bold"
                onClick={handleReset}
                size="default"
              >
                Reset
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    );
  }

  // Desktop view - more compact
  return (
    <Card className="w-full border overflow-hidden">
      <CardHeader className="bg-primary text-white py-2 px-3">
        <CardTitle className="text-lg font-bold">
          Filters
          {filterCount > 0 && (
            <span className="ml-2 bg-white text-primary rounded-full w-5 h-5 inline-flex items-center justify-center text-xs">
              {filterCount}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-2">
        <form onSubmit={handleSubmit} className="space-y-2">
          {/* New Intent Filter */}
          <IntentFilter
            selectedIntent={filters.intent}
            onChange={handleIntentChange}
          />
          <CityFilter selectedCity={filters.city} onChange={handleCityChange} />
          <PriceFilter
            minPrice={filters.priceMin}
            maxPrice={filters.priceMax}
            onChange={handlePriceChange}
          />
          <DateFilter
            startDate={filters.startDate}
            endDate={filters.endDate}
            onChange={handleDateChange}
          />
          <RoomFilter
            selectedBedrooms={filters.bedrooms}
            selectedBathrooms={filters.bathrooms}
            onChange={handleRoomChange}
          />
          <KeywordFilter
            keywords={filters.keywords}
            onChange={handleKeywordChange}
          />

          <div className="flex flex-col gap-2 mt-3">
            <Button
              type="submit"
              className="w-full text-sm font-bold"
              size="sm"
            >
              Apply Filters
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full text-sm font-bold"
              onClick={handleReset}
              size="sm"
            >
              Reset All
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
