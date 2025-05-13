import { useState, useCallback } from "react";
import { FilterValues } from "@/types/filters";

const DEFAULT_FILTERS: FilterValues = {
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

interface UseSearchStateReturn {
  location: string;
  setLocation: (location: string) => void;
  startDate: Date | undefined;
  setStartDate: (date: Date | undefined) => void;
  endDate: Date | undefined;
  setEndDate: (date: Date | undefined) => void;
  guests: number;
  setGuests: (guests: number) => void;
  filters: FilterValues;
  setFilters: (filters: FilterValues) => void;
  handleFilterChange: (newFilters: FilterValues) => void;
  handleFilterReset: () => void;
  getActiveFilterCount: () => number;
}

export const useSearchState = (): UseSearchStateReturn => {
  const [location, setLocation] = useState<string>("");
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [guests, setGuests] = useState<number>(0);
  const [filters, setFilters] = useState<FilterValues>(DEFAULT_FILTERS);

  const handleFilterChange = useCallback((newFilters: FilterValues) => {
    setFilters(newFilters);
  }, []);

  const handleFilterReset = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const getActiveFilterCount = useCallback(() => {
    let count = 0;
    if (
      filters.priceMin !== DEFAULT_FILTERS.priceMin ||
      filters.priceMax !== DEFAULT_FILTERS.priceMax
    )
      count++;
    if (filters.bedrooms) count++;
    if (filters.bathrooms) count++;
    return count;
  }, [filters]);

  return {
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
  };
};
