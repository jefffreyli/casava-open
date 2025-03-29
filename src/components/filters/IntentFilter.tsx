// src/components/filters/IntentFilter.tsx

import React from "react";
import { ListingIntent } from "@/types";
import { Toggle } from "@/components/ui/toggle";
import { Label } from "@/components/ui/label";
import {
  ArrowBendUpRight,
  MagnifyingGlass,
} from "@phosphor-icons/react/dist/ssr";

interface IntentFilterProps {
  selectedIntent: ListingIntent | undefined;
  onChange: (intent: ListingIntent | undefined) => void;
}

export function IntentFilter({ selectedIntent, onChange }: IntentFilterProps) {
  return (
    <div className="mb-2 bg-muted/5 p-3 rounded-md border">
      <Label className="text-sm font-medium text-primary mb-2">
        Listing Type
      </Label>

      <div className="flex gap-2">
        <Toggle
          variant="outline"
          aria-label="Filter by Offerings"
          className={`flex-1 h-10 gap-2 flex-col justify-center ${
            selectedIntent === ListingIntent.OFFERING
              ? "bg-primary text-white"
              : ""
          }`}
          pressed={selectedIntent === ListingIntent.OFFERING}
          onPressedChange={() =>
            onChange(
              selectedIntent === ListingIntent.OFFERING
                ? undefined
                : ListingIntent.OFFERING
            )
          }
        >
          <span className="text-xs font-medium">Offerings</span>
        </Toggle>

        <Toggle
          variant="outline"
          aria-label="Filter by Seekers"
          className={`flex-1 h-10 gap-2 flex-col justify-center ${
            selectedIntent === ListingIntent.LOOKING
              ? "bg-secondary text-white"
              : ""
          }`}
          pressed={selectedIntent === ListingIntent.LOOKING}
          onPressedChange={() =>
            onChange(
              selectedIntent === ListingIntent.LOOKING
                ? undefined
                : ListingIntent.LOOKING
            )
          }
        >
          <span className="text-xs font-medium">Seekers</span>
        </Toggle>
      </div>

      <p className="text-xs text-muted-foreground mt-1">
        {selectedIntent === ListingIntent.OFFERING
          ? "Showing users offering housing"
          : selectedIntent === ListingIntent.LOOKING
          ? "Showing users looking for housing"
          : "Showing all listings"}
      </p>
    </div>
  );
}
