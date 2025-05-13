import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FilterDialog } from "./filters/FilterDialog";
import { FilterValues } from "@/types/filters";

interface SearchSectionProps {
  location: string;
  onLocationChange: (location: string) => void;
  guests: number;
  onGuestsChange: (guests: number) => void;
  filters: FilterValues;
  onFilterChange: (filters: FilterValues) => void;
  onFilterReset: () => void;
  activeFilterCount: number;
  onSearch: () => void;
  onCompareClick: () => void;
  comparisonCount: number;
}

export function SearchSection({
  location,
  onLocationChange,
  guests,
  onGuestsChange,
  filters,
  onFilterChange,
  onFilterReset,
  activeFilterCount,
  onSearch,
  onCompareClick,
  comparisonCount,
}: SearchSectionProps) {
  return (
    <div className="w-full bg-white border-b">
      <div className="container mx-auto px-4 py-4">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="flex-1 w-full">
            <Input
              type="text"
              placeholder="Enter location..."
              value={location}
              onChange={(e) => onLocationChange(e.target.value)}
              className="w-full"
            />
          </div>
          <div className="flex-1 w-full">
            <Input
              type="number"
              placeholder="Number of guests"
              value={guests}
              onChange={(e) => onGuestsChange(parseInt(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            <FilterDialog
              filters={filters}
              onFiltersChange={onFilterChange}
              onReset={onFilterReset}
              activeFilterCount={activeFilterCount}
            />
            <Button onClick={onSearch} className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Search
            </Button>
            {comparisonCount > 0 && (
              <Button
                variant="outline"
                onClick={onCompareClick}
                className="flex items-center gap-2"
              >
                Compare ({comparisonCount})
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
