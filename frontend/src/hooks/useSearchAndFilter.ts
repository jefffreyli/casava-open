import { useState, useCallback, useMemo } from "react";
import { FilterValues } from "@/types/filters";
import { ListingIntent, ListingSource } from "@/types/listing";
import logger from "@/utils/logger";

const DEFAULT_FILTERS: FilterValues = {
  feedId: "",
  city: "",
  priceMin: undefined,
  priceMax: undefined,
  startDate: undefined,
  endDate: undefined,
  rooms: undefined,
  beds: undefined,
  bathrooms: undefined,
  keywords: undefined,
  intent: undefined,
  source: undefined,
  amenities: null,
};

interface UseSearchAndFilterReturn {
  filterValues: FilterValues; // For immediate UI updates (e.g., input fields)
  serverFilterValues: FilterValues; // Values used for server queries, updated on apply

  handleFilterChange: (newFilters: Partial<FilterValues>) => void;
  applyUiFiltersToServer: () => void; // Renamed for clarity
  handleFilterResetAndApply: () => void; // Renamed for clarity
  getActiveFilterCount: () => number;
}

export const useSearchAndFilter = (): UseSearchAndFilterReturn => {
  const [uiFilterValues, setUiFilterValues] =
    useState<FilterValues>(DEFAULT_FILTERS);
  const [serverFilterValues, setServerFilterValues] =
    useState<FilterValues>(DEFAULT_FILTERS);

  const handleFilterChange = useCallback(
    (newFilters: Partial<FilterValues>) => {
      setUiFilterValues((prev) => {
        const updated = { ...prev, ...newFilters };
        logger.debug(
          "[useSearchAndFilter] uiFilterValues updated by handleFilterChange (not yet applied to server):",
          updated
        );
        return updated;
      });
    },
    []
  );

  const applyUiFiltersToServer = useCallback(() => {
    logger.debug(
      "[useSearchAndFilter] Applying UI filters to serverFilterValues:",
      uiFilterValues
    );
    setServerFilterValues(uiFilterValues);
  }, [uiFilterValues]);

  const handleFilterResetAndApply = useCallback(() => {
    logger.debug(
      "[useSearchAndFilter] Filters reset and applying default to server."
    );
    setUiFilterValues(DEFAULT_FILTERS);
    setServerFilterValues(DEFAULT_FILTERS); // Immediately apply reset to trigger refetch with defaults
  }, []);

  const getActiveFilterCount = useCallback(() => {
    const {
      priceMin,
      priceMax,
      bathrooms,
      keywords,
      intent,
      source,
      rooms,
      city,
      startDate,
      endDate,
      feedId,
      amenities,
    } = uiFilterValues;

    let count = 0;
    if (feedId && feedId !== DEFAULT_FILTERS.feedId) count++;
    if (city && city !== DEFAULT_FILTERS.city) count++;
    if (priceMin !== undefined && priceMin !== DEFAULT_FILTERS.priceMin)
      count++;
    if (priceMax !== undefined && priceMax !== DEFAULT_FILTERS.priceMax)
      count++;
    if (startDate !== undefined && startDate !== DEFAULT_FILTERS.startDate)
      count++;
    if (endDate !== undefined && endDate !== DEFAULT_FILTERS.endDate) count++;
    if (rooms !== undefined && rooms !== DEFAULT_FILTERS.rooms) count++;
    if (bathrooms !== undefined && bathrooms !== DEFAULT_FILTERS.bathrooms)
      count++;
    if (keywords && keywords !== DEFAULT_FILTERS.keywords) count++;
    if (intent && intent !== DEFAULT_FILTERS.intent) count++;
    if (source && source !== DEFAULT_FILTERS.source) count++;
    if (
      amenities &&
      amenities.length > 0 &&
      amenities !== DEFAULT_FILTERS.amenities
    )
      count++;

    return count;
  }, [uiFilterValues]);

  return {
    filterValues: uiFilterValues,
    serverFilterValues,
    handleFilterChange,
    applyUiFiltersToServer,
    handleFilterResetAndApply,
    getActiveFilterCount,
  };
};
