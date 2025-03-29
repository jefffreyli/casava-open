import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { BEDROOM_OPTIONS, BATHROOM_OPTIONS } from "@/types";

interface RoomFilterProps {
  selectedBedrooms: string;
  selectedBathrooms: string;
  onChange: (type: "bedrooms" | "bathrooms", value: string) => void;
}

export function RoomFilter({
  selectedBedrooms,
  selectedBathrooms,
  onChange,
}: RoomFilterProps) {
  return (
    <div className="space-y-3 bg-muted/5 p-3 rounded-md border">
      <div className="space-y-1">
        <Label className="text-xs font-medium text-primary">Bedrooms</Label>
        <div className="flex gap-1">
          {BEDROOM_OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              variant={selectedBedrooms === option ? "default" : "outline"}
              className="flex-1 min-w-0 text-xs h-7 px-1"
              onClick={() =>
                onChange("bedrooms", option === selectedBedrooms ? "" : option)
              }
            >
              {option}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-medium text-primary">Bathrooms</Label>
        <div className="flex gap-1">
          {BATHROOM_OPTIONS.map((option) => (
            <Button
              key={option}
              type="button"
              variant={selectedBathrooms === option ? "secondary" : "outline"}
              className="flex-1 min-w-0 text-xs h-7 px-1"
              onClick={() =>
                onChange(
                  "bathrooms",
                  option === selectedBathrooms ? "" : option
                )
              }
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
