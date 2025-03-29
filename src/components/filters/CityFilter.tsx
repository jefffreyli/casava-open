import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { CITIES, City } from "@/types";

interface CityFilterProps {
  selectedCity: City;
  onChange: (city: City) => void;
}

export function CityFilter({ selectedCity, onChange }: CityFilterProps) {
  return (
    <div className="space-y-2 bg-muted/5 p-3 rounded-md border">
      <Label className="text-sm font-medium text-primary">City</Label>
      <div className="grid grid-cols-3 gap-1">
        {CITIES.map((city) => (
          <Button
            key={city}
            type="button"
            variant={selectedCity === city ? "default" : "outline"}
            size="sm"
            className="h-8 text-xs font-medium px-1"
            onClick={() => onChange(city)}
          >
            {city}
          </Button>
        ))}
      </div>
    </div>
  );
}
