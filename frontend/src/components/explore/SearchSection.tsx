import { SearchBar } from "@/components/explore/filters/SearchBar";
import { FilterDialog } from "@/components/explore/filters/FilterDialog";
import { Button } from "@/components/ui/button";
import { BarChart2 } from "lucide-react";
import { FilterValues } from "@/types/filters";
import { PROPERTY_TYPES, AMENITIES } from "@/components/explore/constants";

interface SearchSectionProps {
  location: string;
  onLocationChange: (location: string) => void;
  startDate: Date | undefined;
  endDate: Date | undefined;
  onDateChange: (start: Date | undefined, end: Date | undefined) => void;
  guests: number;
  onGuestsChange: (guests: number) => void;
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  onFilterApply: () => void;
  onFilterReset: () => void;
  activeFilterCount: number;
  onSearch: () => void;
  onCompareClick: () => void;
  comparisonCount: number;
  isMounted: boolean;
}

export const SearchSection = ({
  location,
  onLocationChange,
  startDate,
  endDate,
  onDateChange,
  guests,
  onGuestsChange,
  filters,
  onFiltersChange,
  onFilterApply,
  onFilterReset,
  activeFilterCount,
  onSearch,
  onCompareClick,
  comparisonCount,
  isMounted,
}: SearchSectionProps) => {
  return (
    <div className="w-full bg-white py-6">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex gap-4 items-start">
          <div className="flex-1">
            <SearchBar
              location={location}
              onLocationChange={onLocationChange}
              startDate={startDate}
              endDate={endDate}
              onDateChange={onDateChange}
              guests={guests}
              onGuestsChange={onGuestsChange}
              onSearch={onSearch}
            />
          </div>

          
        </div>


        <div className="flex gap-2 justify-end">
            <FilterDialog
              filters={filters}
              onFiltersChange={onFiltersChange}
              onApply={onFilterApply}
              onReset={onFilterReset}
              activeFilterCount={activeFilterCount}
              propertyTypes={PROPERTY_TYPES}
              amenities={AMENITIES}
            />

            {/* <Button
              onClick={onCompareClick}
              variant="outline"
              className="flex items-center gap-2 bg-white rounded-2xl border border-primary/10 hover:border-primary/20 hover:bg-white w-[140px] justify-between transition-colors"
              disabled={comparisonCount < 2}
            >
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4" />
                <span>Compare</span>
              </div>
              {isMounted && comparisonCount > 0 && (
                <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs">
                  {comparisonCount}
                </span>
              )}
            </Button> */}
          </div>

      </div>
    </div>
  );
};
