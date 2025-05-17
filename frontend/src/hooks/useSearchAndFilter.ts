import { useState, useCallback, useMemo } from "react";
import { FilterValues, City } from "@/types/filters";
import { ListingIntent, ListingSource } from "@/types/listing";

const DEFAULT_FILTERS: FilterValues = {
  feedId: "",
  city: "",
  priceMin: undefined,
  priceMax: undefined,
  startDate: undefined,
  endDate: undefined,
  bedrooms: undefined,
  beds: undefined,
  bathrooms: undefined,
  keywords: undefined,
  intent: undefined,
  source: undefined,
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
  handleFilterChange: (newFilters: Partial<FilterValues>) => void;
  handleFilterReset: () => void;
  getActiveFilterCount: () => number;
  isValidDateRange: boolean;
}

export const useSearchAndFilter = (): UseSearchAndFilterReturn => {
  const [location, setLocation] = useState<string>("");
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [guests, setGuests] = useState<number>(0);
  const [filterValues, setFilterValues] =
    useState<FilterValues>(DEFAULT_FILTERS);

  const isValidDateRange = useMemo(() => {
    if (!startDate || !endDate) return true;
    return startDate <= endDate;
  }, [startDate, endDate]);

  const handleFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      setFilterValues((prev) => ({
        ...prev,
        ...newFilters,
      }));
    },
    []
  );

  const handleFilterReset = useCallback(() => {
    setFilterValues(DEFAULT_FILTERS);
    setLocation("");
    setStartDate(undefined);
    setEndDate(undefined);
    setGuests(0);
  }, []);

  const getActiveFilterCount = useCallback(() => {
    const {
      priceMin,
      priceMax,
      bedrooms,
      bathrooms,
      propertyType,
      amenities,
      keywords,
      intent,
      source,
    } = filterValues;

    let count = 0;
    if (priceMin !== undefined || priceMax !== undefined) count++;
    if (bedrooms) count++;
    if (bathrooms) count++;
    if (propertyType) count++;
    if (amenities?.length) count++;
    if (keywords) count++;
    if (intent) count++;
    if (source) count++;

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
    isValidDateRange,
  };
};
