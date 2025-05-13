import { useState, useCallback } from "react";
import { FilterValues } from "@/types/filters";

const DEFAULT_FILTERS: FilterValues = {
  feedId: "feedId",
  city: "",
  priceMin: 0,
  priceMax: 0,
  startDate: "",
  endDate: "",
  bedrooms: 0,
  beds: 0,
  bathrooms: 0,
  keywords: "",
  propertyType: null,
  amenities: null,
  minPrice: null,
  maxPrice: null,
};

interface UseSearchAndFilterReturn {
  location: string;
  setLocation: (location: string) => void;
  startDate: Date | undefined;
  setStartDate: (date: Date | undefined) => void;
  endDate: Date | undefined;
  setEndDate: (date: Date | undefined) => void;
  guests: number;
  setGuests: (guests: number) => void;
  filterValues: FilterValues;
  setFilterValues: (filterValues: FilterValues) => void;
  handleFilterChange: (newFilters: FilterValues) => void;
  handleFilterReset: () => void;
  getActiveFilterCount: () => number;
}

export const useSearchAndFilter = (): UseSearchAndFilterReturn => {
  const [location, setLocation] = useState<string>("");
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [guests, setGuests] = useState<number>(0);
  const [filterValues, setFilterValues] = useState<FilterValues>(DEFAULT_FILTERS);

  const handleFilterChange = useCallback((newFilters: FilterValues) => {
    setFilterValues(newFilters);
  }, []);

  const handleFilterReset = useCallback(() => {
    setFilterValues(DEFAULT_FILTERS);
  }, []);

  const getActiveFilterCount = useCallback(() => {
    let count = 0;
    if (
      filterValues.priceMin !== DEFAULT_FILTERS.priceMin ||
      filterValues.priceMax !== DEFAULT_FILTERS.priceMax
    )
      count++;
    if (filterValues.bedrooms) count++;
    if (filterValues.bathrooms) count++;
    return count;
  }, [filterValues]);

  return {
    location,
    setLocation,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    guests,
    setGuests,
    filterValues,
    setFilterValues,
    handleFilterChange,
    handleFilterReset,
    getActiveFilterCount,
  };
};
