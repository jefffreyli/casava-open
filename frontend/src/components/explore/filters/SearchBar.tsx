"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MagnifyingGlassIcon,
  CalendarIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";

interface SearchBarProps {
  location: string;
  onLocationChange: (location: string) => void;
  startDate: Date | undefined;
  endDate: Date | undefined;
  onDateChange: (start: Date | undefined, end: Date | undefined) => void;
  guests: number;
  onGuestsChange: (guests: number) => void;
  onSearch: () => void;
}

export function SearchBar({
  location,
  onLocationChange,
  startDate,
  endDate,
  onDateChange,
  guests,
  onGuestsChange,
  onSearch,
}: SearchBarProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-6">
      {/* Location */}
      <div className="md:col-span-5 relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <MagnifyingGlassIcon className="h-5 w-5 text-orange-500" />
        </div>
        <Input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="Enter city or area"
          className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      {/* Dates */}
      <div className="md:col-span-4 relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <CalendarIcon className="h-5 w-5 text-orange-500" />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 justify-start font-normal"
            >
              {startDate && endDate
                ? `${format(startDate, "MMM d")} → ${format(endDate, "MMM d")}`
                : "From → To"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="flex gap-2 p-2">
              <CalendarComponent
                mode="single"
                selected={startDate}
                onSelect={(date) => onDateChange(date, endDate)}
                initialFocus
              />
              <CalendarComponent
                mode="single"
                selected={endDate}
                onSelect={(date) => onDateChange(startDate, date)}
                initialFocus
                fromDate={startDate}
              />
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Guests and Search */}
      <div className="md:col-span-3 flex items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="flex items-center gap-2 bg-white rounded-md border border-primary/10 hover:border-primary/20 hover:bg-white w-[140px] justify-between transition-colors"
            >
              <div className="flex items-center gap-2">
                <UsersIcon className="h-4 w-4" />
                <span>{guests > 0 ? `${guests} guests` : "Add guests"}</span>
              </div>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-52 p-2" align="start">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="font-medium">Number of guests</div>
                <div className="text-sm text-muted-foreground">
                  How many people?
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => onGuestsChange(Math.max(0, guests - 1))}
                  disabled={guests === 0}
                >
                  -
                </Button>
                <span className="w-4 text-center">{guests}</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => onGuestsChange(guests + 1)}
                >
                  +
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <Button
          onClick={onSearch}
          variant="outline"
          className="flex items-center gap-2 bg-white rounded-md border border-primary/10 hover:border-primary/20 hover:bg-white w-[140px] justify-between transition-colors"
        >
          <div className="flex items-center gap-2">
            <MagnifyingGlassIcon className="h-4 w-4" />
            <span>Search</span>
          </div>
        </Button>
      </div>
    </div>
  );
}
