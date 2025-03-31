import React from "react";
import { Button } from "@/components/ui/button";
import { Plus, Check } from "lucide-react";
import { Listing } from "@/types";

interface CompareButtonProps {
  listing: Listing;
  isSelected: boolean;
  onToggle: (listing: Listing) => void;
  className?: string;
}

export const CompareButton: React.FC<CompareButtonProps> = ({
  listing,
  isSelected,
  onToggle,
  className = "",
}) => {
  return (
    <Button
      onClick={() => onToggle(listing)}
      variant={isSelected ? "default" : "outline"}
      className={`flex items-center gap-2 transition-all duration-200 ${
        isSelected
          ? "bg-primary text-white"
          : "bg-white/80 hover:border-primary/50"
      } ${className}`}
      title={isSelected ? "Remove from comparison" : "Add to comparison"}
    >
      {isSelected ? (
        <>
          <Check className="h-4 w-4" />
          <span className="text-xs">Added to compare</span>
        </>
      ) : (
        <>
          <Plus className="h-4 w-4" />
          <span className="text-xs">Add to compare</span>
        </>
      )}
    </Button>
  );
};

export default CompareButton;
