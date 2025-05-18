// frontend/src/components/filters/FilterBar.tsx
"use client";

import React from "react";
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
import { SlidersHorizontal, X } from "lucide-react";

// Define more specific property types if available and make sense for your app
const PROPERTY_TYPES = [
  "apartment",
  "house",
  "condo",
  "studio",
  "room",
  "townhouse",
  "loft",
  // Add other relevant types
];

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
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    onFilterChange({ [name]: value === "" ? undefined : Number(value) });
  };

  const handleSelectChange = (name: keyof FilterValues, value: string) => {
    onFilterChange({
      [name]: value === "" || value === "any" ? undefined : value,
    });
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow border border-gray-200 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-gray-700" />
          <h2 className="text-lg font-semibold text-gray-900">More Filters</h2>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-1 px-2 py-0.5 text-xs">
              {activeFilterCount} active
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onFilterReset}
            className="text-gray-500 hover:text-gray-800 flex items-center gap-1 text-xs"
          >
            <X className="h-3 w-3" />
            Clear all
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
            value={filterValues.priceMin || ""}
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
            value={filterValues.priceMax || ""}
            onChange={handleInputChange}
            placeholder="e.g., 2000"
            className="mt-1 h-9 text-sm"
            min="0"
          />
        </div>

        {/* Property Type Filter */}
        <div>
          <Label
            htmlFor="propertyType"
            className="text-sm font-medium text-gray-700"
          >
            Property Type
          </Label>
          <Select
            value={filterValues.propertyType || ""}
            onValueChange={(value) => handleSelectChange("propertyType", value)}
          >
            <SelectTrigger id="propertyType" className="mt-1 h-9 text-sm">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any Type</SelectItem>
              {PROPERTY_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Bedrooms Filter */}
        <div>
          <Label
            htmlFor="bedrooms"
            className="text-sm font-medium text-gray-700"
          >
            Bedrooms
          </Label>
          <Select
            value={filterValues.bedrooms?.toString() || ""}
            onValueChange={(value) => handleSelectChange("bedrooms", value)}
          >
            <SelectTrigger id="bedrooms" className="mt-1 h-9 text-sm">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {[1, 2, 3, 4, 5].map((num) => (
                <SelectItem key={num} value={num.toString()}>
                  {num}
                  {num === 5 ? "+" : ""} bed{num > 1 ? "s" : ""}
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
            value={filterValues.bathrooms?.toString() || ""}
            onValueChange={(value) => handleSelectChange("bathrooms", value)}
          >
            <SelectTrigger id="bathrooms" className="mt-1 h-9 text-sm">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {[1, 1.5, 2, 2.5, 3].map((num) => (
                <SelectItem key={num} value={num.toString()}>
                  {num}
                  {num === 3 ? "+" : ""} bath{num > 1 ? "s" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Keywords Filter - Add if needed */}
        {/* <div>
          <Label htmlFor="keywords" className="text-sm font-medium text-gray-700">
            Keywords
          </Label>
          <Input
            id="keywords"
            name="keywords"
            type="text"
            value={filterValues.keywords || ""}
            onChange={(e) => onFilterChange({ keywords: e.target.value || undefined })}
            placeholder="e.g., furnished, pets allowed"
            className="mt-1 h-9 text-sm"
          />
        </div> */}
      </div>
    </div>
  );
}
