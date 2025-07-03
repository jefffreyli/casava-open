"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FilterValues } from "@/types/filters";
import { Badge } from "@/components/ui/badge";
import { AdjustmentsHorizontalIcon } from "@heroicons/react/24/outline";

interface FilterDialogProps {
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  onReset: () => void;
  activeFilterCount: number;
}

export function FilterDialog({
  filters,
  onFiltersChange,
  onReset,
  activeFilterCount,
}: FilterDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center gap-2">
          <AdjustmentsHorizontalIcon className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-2">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Filters</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Add filter components here */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onReset}>
              Reset
            </Button>
            <Button onClick={() => onFiltersChange(filters)}>
              Apply Filters
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
