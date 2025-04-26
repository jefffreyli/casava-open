"use client";

import React from "react";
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
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { FilterValues } from "@/types";
import { SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface FilterDialogProps {
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  onApply: () => void;
  onReset: () => void;
  activeFilterCount: number;
  propertyTypes: string[];
  amenities: string[];
}

export function FilterDialog({
  filters,
  onFiltersChange,
  onApply,
  onReset,
  activeFilterCount,
  propertyTypes,
  amenities,
}: FilterDialogProps) {
  const handlePriceChange = (value: number[]) => {
    onFiltersChange({
      ...filters,
      priceMin: value[0],
      priceMax: value[1],
    });
  };

  const handleBedroomChange = (value: string) => {
    onFiltersChange({
      ...filters,
      bedrooms: value === filters.bedrooms ? "" : value,
    });
  };

  const handleBathroomChange = (value: string) => {
    onFiltersChange({
      ...filters,
      bathrooms: value === filters.bathrooms ? "" : value,
    });
  };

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

          <div className="space-y-2">
            <Label>Property Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {propertyTypes.map((type) => (
                <Button
                  key={type}
                  variant={
                    filters.propertyType === type ? "default" : "outline"
                  }
                  className="w-full justify-start"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      propertyType: filters.propertyType === type ? null : type,
                    })
                  }
                >
                  {type}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Amenities</Label>
            <div className="grid grid-cols-2 gap-2">
              {amenities.map((amenity) => (
                <Button
                  key={amenity}
                  variant={
                    filters.amenities?.includes(amenity) ? "default" : "outline"
                  }
                  className="w-full justify-start"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      amenities: filters.amenities?.includes(amenity)
                        ? filters.amenities.filter((a) => a !== amenity)
                        : [...(filters.amenities || []), amenity],
                    })
                  }
                >
                  {amenity}
                </Button>
              ))}
            </div>
          </div>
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
