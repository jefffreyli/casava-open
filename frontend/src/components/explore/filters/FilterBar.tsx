"use client";

import React from "react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Home,
  Building2,
  Trees,
  Mountain,
  Castle,
  Warehouse,
  Building,
  Hotel,
} from "lucide-react";

interface FilterBarProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
}

const categories = [
  { id: "apartment", label: "Apartments", icon: Building2 },
  { id: "house", label: "Houses", icon: Home },
  { id: "condo", label: "Condos", icon: Building },
  { id: "townhouse", label: "Townhouses", icon: Castle },
  { id: "studio", label: "Studios", icon: Hotel },
  { id: "duplex", label: "Duplexes", icon: Warehouse },
  { id: "lakefront", label: "Lakefront", icon: Mountain },
  { id: "countryside", label: "Countryside", icon: Trees },
];

export function FilterBar({
  selectedCategory,
  onCategoryChange,
}: FilterBarProps) {
  return (
    <ScrollArea className="w-full whitespace-nowrap">
      <div className="flex w-max space-x-4 p-4">
        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <Button
              key={category.id}
              onClick={() => onCategoryChange(category.id)}
              variant={selectedCategory === category.id ? "default" : "ghost"}
              className={cn(
                "flex flex-col items-center gap-2 h-auto py-2 px-4",
                selectedCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-xs font-medium">{category.label}</span>
            </Button>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
