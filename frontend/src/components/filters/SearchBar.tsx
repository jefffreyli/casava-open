"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Calendar, Users } from "lucide-react";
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
    <div className="flex flex-col gap-4">
      {/* Location */}
      <div className="flex items-center gap-2 bg-white rounded-2xl border border-primary/10 p-3 hover:border-primary/20 transition-colors">
        <Search className="h-4 w-4 text-primary/60" />
        <span className="text-sm font-medium text-primary/80 min-w-20">
          Location
        </span>
        <Input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="Enter city or area"
          className="border-0 p-0 focus-visible:ring-0 text-sm bg-transparent"
        />
      </div>

      <div className="flex gap-4">
        {/* Dates */}
        <div className="flex items-center gap-2 bg-white rounded-2xl border border-primary/10 p-3 flex-1 hover:border-primary/20 transition-colors">
          <Calendar className="h-4 w-4 text-primary/60" />
          <span className="text-sm font-medium text-primary/80 min-w-20">
            Dates
          </span>
          <div className="flex gap-2 items-center flex-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  className={`p-0 h-auto font-normal text-sm hover:bg-transparent ${
                    !startDate && "text-muted-foreground"
                  }`}
                >
                  {startDate ? format(startDate, "MMM d") : "From"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  mode="single"
                  selected={startDate}
                  onSelect={(date) => onDateChange(date, endDate)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            <span className="text-muted-foreground">→</span>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  className={`p-0 h-auto font-normal text-sm hover:bg-transparent ${
                    !endDate && "text-muted-foreground"
                  }`}
                >
                  {endDate ? format(endDate, "MMM d") : "To"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  mode="single"
                  selected={endDate}
                  onSelect={(date) => onDateChange(startDate, date)}
                  initialFocus
                  fromDate={startDate}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Guests */}
        <div className="flex items-center gap-2 bg-white rounded-2xl border border-primary/10 p-3 hover:border-primary/20 transition-colors">
          <Users className="h-4 w-4 text-primary/60" />
          <span className="text-sm font-medium text-primary/80 min-w-16">
            Guests
          </span>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                className={`p-0 h-auto font-normal text-sm hover:bg-transparent ${
                  guests === 0 && "text-muted-foreground"
                }`}
              >
                {guests > 0 ? `${guests} guests` : "Add guests"}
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
        </div>

        {/* Search button */}
        <Button
          onClick={onSearch}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 rounded-2xl"
        >
          Search
        </Button>
      </div>
    </div>
  );
}
