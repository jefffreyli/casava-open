import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useState, useEffect } from "react";

interface PriceFilterProps {
  minPrice: number;
  maxPrice: number;
  onChange: (min: number, max: number) => void;
}

export function PriceFilter({
  minPrice,
  maxPrice,
  onChange,
}: PriceFilterProps) {
  const [localMin, setLocalMin] = useState(minPrice);
  const [localMax, setLocalMax] = useState(maxPrice);

  // Absolute min/max for slider
  const absoluteMin = 0;
  const absoluteMax = 5000;

  useEffect(() => {
    setLocalMin(minPrice);
    setLocalMax(maxPrice);
  }, [minPrice, maxPrice]);

  const handleSliderChange = (values: number[]) => {
    if (values.length === 2) {
      setLocalMin(values[0]);
      setLocalMax(values[1]);
    }
  };

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setLocalMin(value);
    }
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value)) {
      setLocalMax(value);
    }
  };

  const handleApply = () => {
    onChange(localMin, localMax);
  };

  return (
    <div className="space-y-2 bg-muted/5 p-3 rounded-md border">
      <Label className="text-sm font-medium text-primary">Price Range</Label>

      <div className="mb-3">
        <Slider
          min={absoluteMin}
          max={absoluteMax}
          step={100}
          value={[localMin, localMax]}
          onValueChange={handleSliderChange}
          onValueCommit={handleApply}
          className="my-4"
        />
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-2 text-primary font-medium">
            $
          </span>
          <Input
            type="number"
            value={localMin}
            onChange={handleMinChange}
            onBlur={handleApply}
            className="pl-6 border h-8 text-xs"
            min={0}
          />
        </div>
        <span className="text-muted-foreground text-xs">to</span>
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-2 text-primary font-medium">
            $
          </span>
          <Input
            type="number"
            value={localMax}
            onChange={handleMaxChange}
            onBlur={handleApply}
            className="pl-6 border h-8 text-xs"
            min={0}
          />
        </div>
      </div>
    </div>
  );
}
