"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Calendar } from "@/components/ui/calendar";
import { MagnifyingGlass, CurrencyDollar } from "@phosphor-icons/react";
import { WaitlistModal } from "./WaitlistModal";

interface FilterState {
  location?: string;
  availableStart: Date | null;
  availableEnd: Date | null;
  min_price?: string;
  max_price?: string;
}

export function HeroSection() {
  const router = useRouter();
  const [isPriceOpen, setIsPriceOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    availableStart: null,
    availableEnd: null,
    min_price: "1000",
    max_price: "3200",
  });

  const [priceRange, setPriceRange] = useState<number[]>([1000, 3200]);

  const handleSearch = () => {
    if (!filters.location) {
      console.error("Search failed: Location is required");
      return;
    }

    const params = new URLSearchParams();
    if (filters.min_price) params.set("min_price", filters.min_price);
    if (filters.max_price) params.set("max_price", filters.max_price);
    if (filters.availableStart)
      params.set("available_start", filters.availableStart.toISOString());
    if (filters.availableEnd)
      params.set("available_end", filters.availableEnd.toISOString());

    router.push(`/listings?${params.toString()}`);
  };

  const PriceContent = (
    <div className="w-[400px] p-6 h-screen flex flex-col">
      <Slider
        value={priceRange}
        onValueChange={setPriceRange}
        min={0}
        max={10000}
        step={100}
      />
      <div className="mt-6 flex justify-between">
        <span className="text-sm text-gray-600">
          ${priceRange[0].toLocaleString()} - ${priceRange[1].toLocaleString()}
        </span>
        <Button
          onClick={() => {
            setFilters((prev) => ({
              ...prev,
              min_price: priceRange[0].toString(),
              max_price: priceRange[1].toString(),
            }));
            setIsPriceOpen(false);
          }}
        >
          Apply
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center pb-24">
      <div className="w-full max-w-7xl px-4">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="mb-6 font-serif text-5xl font-bold text-gray-900 md:text-7xl">
            Find your next
            <span className="mt-2 block text-primary">sublease</span>
          </h1>
          <p className="text-lg text-gray-600">
            The easiest way to find or list your next sublease
          </p>

          <div className="mt-8">
            <WaitlistModal />
          </div>
        </div>
      </div>
    </div>
  );
}
