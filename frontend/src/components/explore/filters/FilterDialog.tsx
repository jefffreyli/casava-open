"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FilterValues } from "@/types";
import { SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RoomsAndBeds from "./RoomsAndBedsFilter";
import FeedFilter from "./FeedFilter";
import { Feed } from "@/types/feed";
import AmenitiesFilter from "./AmenitiesFilter";

interface FilterDialogProps {
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  onApply: () => void;
  onReset: () => void;
  activeFilterCount: number;
  propertyTypes: string[];
  amenities: string[];
}

const mockFeeds: Feed[] = [
  { id: 1, name: "Tech News", source: "Facebook", updatedAt: "2 hours ago" },
  {
    id: 2,
    name: "Apartments SF",
    source: "Craigslist",
    updatedAt: "1 day ago",
  },
  {
    id: 3,
    name: "Job Listings",
    source: "Craigslist",
    updatedAt: "3 days ago",
  },
  {
    id: 4,
    name: "Job Listings",
    source: "Craigslist",
    updatedAt: "3 days ago",
  },
  {
    id: 5,
    name: "Job Listings",
    source: "Craigslist",
    updatedAt: "3 days ago",
  },
];

export function FilterDialog({
  filters,
  onFiltersChange,
  onApply,
  onReset,
  activeFilterCount,
  propertyTypes,
  amenities,
}: FilterDialogProps) {
  const [selectedFeeds, setSelectedFeeds] = useState<number[]>(
    mockFeeds.map((f) => f.id)
  );

  // const handlePriceChange = (value: number[]) => {
  //   onFiltersChange({
  //     ...filters,
  //     priceMin: value[0],
  //     priceMax: value[1],
  //   });
  // };

  // const handleBedroomChange = (value: string) => {
  //   onFiltersChange({
  //     ...filters,
  //     bedrooms: value === filters.bedrooms ? "" : value,
  //   });
  // };

  // const handleBathroomChange = (value: string) => {
  //   onFiltersChange({
  //     ...filters,
  //     bathrooms: value === filters.bathrooms ? "" : value,
  //   });
  // };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="flex items-center gap-2 bg-white rounded-lg shadow-sm hover:bg-white w-[140px] justify-between"
        >
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
          </div>
          {activeFilterCount > 0 && (
            <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Filters</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Refine your search with additional filters
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Feed filter */}
          <FeedFilter
            feeds={mockFeeds}
            selectedFeeds={selectedFeeds}
            onChange={setSelectedFeeds}
          />

          <div className="border-t border-gray-200" />

          {/* Price filter */}
          <div className="space-y-2">
            <Label>Price Range</Label>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Input
                  type="number"
                  placeholder="Min"
                  value={filters.minPrice || ""}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      minPrice: e.target.value
                        ? parseInt(e.target.value)
                        : null,
                    })
                  }
                  className="w-full"
                />
              </div>
              <span className="text-muted-foreground">to</span>
              <div className="flex-1">
                <Input
                  type="number"
                  placeholder="Max"
                  value={filters.maxPrice || ""}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      maxPrice: e.target.value
                        ? parseInt(e.target.value)
                        : null,
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* <div className="border-t border-gray-200" /> */}

          {/* Rooms and Beds filter */}
          {/* <RoomsAndBeds
            bedrooms={filters.bedrooms}
            beds={filters.beds}
            bathrooms={filters.bathrooms}
            onChange={(type, value) =>
              onFiltersChange({
                ...filters,
                [type]: value,
              })
            }
          /> */}

          <div className="border-t border-gray-200" />

          {/* Amenities filter */}
          {/* <AmenitiesFilter
            amenities={amenities}
            filters={filters}
            onFiltersChange={onFiltersChange}
          /> */}
        </div> 
        <DialogFooter className="flex justify-between items-center">
          <Button
            variant="ghost"
            onClick={onReset}
            className="text-muted-foreground hover:text-foreground"
          >
            Reset
          </Button>
          <Button onClick={onApply}>Apply Filters</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
