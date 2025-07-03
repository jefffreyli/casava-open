import { useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { CalendarIcon } from "@heroicons/react/24/outline";

interface DateFilterProps {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
}

export function DateFilter({ startDate, endDate, onChange }: DateFilterProps) {
  const [startDateObj, setStartDateObj] = useState<Date | undefined>(
    startDate ? new Date(startDate) : undefined
  );

  const [endDateObj, setEndDateObj] = useState<Date | undefined>(
    endDate ? new Date(endDate) : undefined
  );

  const formatDate = (date: Date) => {
    return date.toISOString().split("T")[0];
  };

  const formatDisplayDate = (date: Date) => {
    return format(date, "MM/dd/yy");
  };

  const handleStartDateSelect = (selected: Date | undefined) => {
    setStartDateObj(selected);
    if (selected) {
      onChange(formatDate(selected), endDate);
    }
  };

  const handleEndDateSelect = (selected: Date | undefined) => {
    setEndDateObj(selected);
    if (selected) {
      onChange(startDate, formatDate(selected));
    }
  };

  return (
    <div className="space-y-2 bg-gray-50/50 p-4 rounded-lg border border-gray-200">
      <Label className="text-sm font-medium text-gray-900">Availability</Label>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="start-date" className="text-xs text-gray-600">
            From
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="start-date"
                variant="outline"
                className="w-full justify-start text-left font-normal h-11 rounded-full bg-white border-gray-200 hover:bg-gray-50 transition-colors duration-200 relative"
              >
                <span className="text-sm text-gray-700">
                  {startDateObj
                    ? formatDisplayDate(startDateObj)
                    : "Start date"}
                </span>
                <CalendarIcon className="h-4 w-4 text-gray-500 absolute right-4 top-1/2 -translate-y-1/2" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0 border border-gray-200 rounded-2xl bg-white shadow-none"
              align="start"
            >
              <Calendar
                mode="single"
                selected={startDateObj}
                onSelect={handleStartDateSelect}
                initialFocus
                className="rounded-2xl"
                classNames={{
                  day_selected:
                    "bg-orange-500 text-white hover:bg-orange-600 hover:text-white focus:bg-orange-500 focus:text-white rounded-full",
                  day_today: "bg-gray-100 text-gray-900 rounded-full",
                  day_outside:
                    "day-outside text-gray-400 opacity-50 aria-selected:bg-gray-100/50 aria-selected:text-gray-400 aria-selected:opacity-30",
                  day_disabled: "text-gray-400 opacity-50",
                  day_range_middle:
                    "aria-selected:bg-gray-100 aria-selected:text-gray-900",
                  day_hidden: "invisible",
                  caption: "flex justify-center pt-1 relative items-center",
                  caption_label: "text-sm font-medium",
                  nav: "space-x-1 flex items-center",
                  nav_button:
                    "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 rounded-full",
                  nav_button_previous: "absolute left-1",
                  nav_button_next: "absolute right-1",
                  table: "w-full border-collapse space-y-1",
                  head_row: "flex",
                  head_cell:
                    "text-gray-500 rounded-md w-9 font-normal text-[0.8rem]",
                  row: "flex w-full mt-2",
                  cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-gray-100/50 [&:has([aria-selected])]:bg-gray-100 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
                  day: "h-9 w-9 p-0 font-normal aria-selected:opacity-100 rounded-full",
                  day_range_end: "day-range-end",
                }}
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="end-date" className="text-xs text-gray-600">
            To
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="end-date"
                variant="outline"
                className="w-full justify-start text-left font-normal h-11 rounded-full bg-white border-gray-200 hover:bg-gray-50 transition-colors duration-200 relative"
              >
                <span className="text-sm text-gray-700">
                  {endDateObj ? formatDisplayDate(endDateObj) : "End date"}
                </span>
                <CalendarIcon className="h-4 w-4 text-gray-500 absolute right-4 top-1/2 -translate-y-1/2" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0 border border-gray-200 rounded-2xl bg-white shadow-none"
              align="start"
            >
              <Calendar
                mode="single"
                selected={endDateObj}
                onSelect={handleEndDateSelect}
                initialFocus
                fromDate={startDateObj}
                className="rounded-2xl"
                classNames={{
                  day_selected:
                    "bg-orange-500 text-white hover:bg-orange-600 hover:text-white focus:bg-orange-500 focus:text-white rounded-full",
                  day_today: "bg-gray-100 text-gray-900 rounded-full",
                  day_outside:
                    "day-outside text-gray-400 opacity-50 aria-selected:bg-gray-100/50 aria-selected:text-gray-400 aria-selected:opacity-30",
                  day_disabled: "text-gray-400 opacity-50",
                  day_range_middle:
                    "aria-selected:bg-gray-100 aria-selected:text-gray-900",
                  day_hidden: "invisible",
                  caption: "flex justify-center pt-1 relative items-center",
                  caption_label: "text-sm font-medium",
                  nav: "space-x-1 flex items-center",
                  nav_button:
                    "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 rounded-full",
                  nav_button_previous: "absolute left-1",
                  nav_button_next: "absolute right-1",
                  table: "w-full border-collapse space-y-1",
                  head_row: "flex",
                  head_cell:
                    "text-gray-500 rounded-md w-9 font-normal text-[0.8rem]",
                  row: "flex w-full mt-2",
                  cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-gray-100/50 [&:has([aria-selected])]:bg-gray-100 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
                  day: "h-9 w-9 p-0 font-normal aria-selected:opacity-100 rounded-full",
                  day_range_end: "day-range-end",
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
