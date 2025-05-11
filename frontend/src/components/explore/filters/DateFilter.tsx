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
import { Calendar as CalendarIcon } from "lucide-react";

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
    return format(date, "MM/dd/yy"); // Shorter date format to prevent overflow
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
    <div className="space-y-2 bg-muted/5 p-3 rounded-md border">
      <Label className="text-sm font-medium text-primary">Availability</Label>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="start-date" className="text-xs text-primary">
            From
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="start-date"
                variant="outline"
                className="w-full justify-start text-left font-normal h-8 text-xs truncate"
              >
                <CalendarIcon className="min-w-3 h-3 w-3 mr-1" />
                <span className="truncate">
                  {startDateObj
                    ? formatDisplayDate(startDateObj)
                    : "Start date"}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={startDateObj}
                onSelect={handleStartDateSelect}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-1">
          <Label htmlFor="end-date" className="text-xs text-primary">
            To
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="end-date"
                variant="outline"
                className="w-full justify-start text-left font-normal h-8 text-xs truncate"
              >
                <CalendarIcon className="min-w-3 h-3 w-3 mr-1" />
                <span className="truncate">
                  {endDateObj ? formatDisplayDate(endDateObj) : "End date"}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={endDateObj}
                onSelect={handleEndDateSelect}
                initialFocus
                fromDate={startDateObj} // Can't select dates before start date
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
