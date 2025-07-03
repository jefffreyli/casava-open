// frontend/src/components/filters/FilterBar.tsx
"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FilterValues } from "@/types/filters"; // Ensure path is correct
import { XMarkIcon } from "@heroicons/react/24/outline";

interface FilterBarProps {
  filterValues: FilterValues;
  onFilterChange: (newFilters: Partial<FilterValues>) => void;
  onFilterReset: () => void;
  activeFilterCount: number;
}

export function FilterBar({
  filterValues,
  onFilterChange,
  onFilterReset,
  activeFilterCount,
}: FilterBarProps) {
  // Local state for temporary filter values
  const [tempFilters, setTempFilters] = useState<Partial<FilterValues>>({
    priceMin: filterValues.priceMin,
    priceMax: filterValues.priceMax,
    rooms: filterValues.rooms,
    bathrooms: filterValues.bathrooms,
  });

  // Update temp filters when filterValues prop changes
  useEffect(() => {
    setTempFilters({
      priceMin: filterValues.priceMin,
      priceMax: filterValues.priceMax,
      rooms: filterValues.rooms,
      bathrooms: filterValues.bathrooms,
    });
  }, [filterValues]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTempFilters(prev => ({
      ...prev,
      [name]: value === "" ? undefined : Number(value)
    }));
  };

  const handleSelectChange = (name: string, value: string) => {
    if (value === "any") {
      setTempFilters(prev => ({
        ...prev,
        [name]: undefined
      }));
    } else {
      setTempFilters(prev => ({
        ...prev,
        [name]: Number(value)
      }));
    }
  };

  const handleApplyFilters = () => {
    onFilterChange(tempFilters);
  };

  const handleReset = () => {
    setTempFilters({
      priceMin: undefined,
      priceMax: undefined,
      rooms: undefined,
      bathrooms: undefined,
    });
    onFilterReset();
  };

  return (
    <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* <SlidersHorizontal className="h-5 w-5 text-gray-700" /> */}
          <h2 className="text-lg font-semibold text-gray-900">More Filters</h2>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 px-2 py-0.5 text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-gray-500 hover:text-gray-800 flex items-center gap-1 text-xs"
          >
            <XMarkIcon className="h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto pr-2">
        {/* Price Min Filter */}
        <div>
          <Label
            htmlFor="priceMin"
            className="text-sm font-medium text-gray-700"
          >
            Min Price ($)
          </Label>
          <Input
            id="priceMin"
            name="priceMin"
            type="number"
            value={tempFilters.priceMin || ""}
            onChange={handleInputChange}
            placeholder="e.g., 500"
            className="mt-1 h-9 text-sm"
            min="0"
          />
        </div>

        {/* Price Max Filter */}
        <div>
          <Label
            htmlFor="priceMax"
            className="text-sm font-medium text-gray-700"
          >
            Max Price ($)
          </Label>
          <Input
            id="priceMax"
            name="priceMax"
            type="number"
            value={tempFilters.priceMax || ""}
            onChange={handleInputChange}
            placeholder="e.g., 2000"
            className="mt-1 h-9 text-sm"
            min="0"
          />
        </div>

        {/* Rooms Filter */}
        <div>
          <Label htmlFor="rooms" className="text-sm font-medium text-gray-700">
            Rooms
          </Label>
          <Select
            value={tempFilters.rooms?.toString() || ""}
            onValueChange={(value) => handleSelectChange("rooms", value)}
          >
            <SelectTrigger id="rooms" className="mt-1 h-9 text-sm">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {[1, 2, 3, 4, 5].map((num) => (
                <SelectItem key={num} value={num.toString()}>
                  {num}
                  {num === 5 ? "+" : ""} room{num > 1 ? "s" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Bathrooms Filter */}
        <div>
          <Label
            htmlFor="bathrooms"
            className="text-sm font-medium text-gray-700"
          >
            Bathrooms
          </Label>
          <Select
            value={tempFilters.bathrooms?.toString() || ""}
            onValueChange={(value) => handleSelectChange("bathrooms", value)}
          >
            <SelectTrigger id="bathrooms" className="mt-1 h-9 text-sm">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {[1, 2, 3, 4, 5].map((num) => (
                <SelectItem key={num} value={num.toString()}>
                  {num}
                  {num === 5 ? "+" : ""} bath{num > 1 ? "s" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Apply Filter Button */}
      <div className="pt-4 border-t border-gray-200">
        <Button 
          onClick={handleApplyFilters} 
          className="w-full bg-primary hover:bg-primary/90"
        >
          Apply Filters
        </Button>
      </div>
    </div>
  );
}
