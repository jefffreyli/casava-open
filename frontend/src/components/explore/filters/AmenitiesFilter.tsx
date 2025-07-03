import React from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FilterValues } from "@/types/filters";

interface AmenitiesFilterProps {
  amenities: string[];
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
}

const AmenitiesFilter = ({
  amenities,
  filters,
  onFiltersChange,
}: AmenitiesFilterProps) => {
  return (
    <div>
      <div className="space-y-2">
        <Label>Amenities</Label>
        <div className="grid grid-cols-2 gap-2">
          {amenities.map((amenity) => (
            <Button
              key={amenity}
              variant={
                filters.amenities?.includes(amenity) ? "default" : "outline"
              }
              className="w-full justify-start text-sm font-medium"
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
  );
};

export default AmenitiesFilter;
