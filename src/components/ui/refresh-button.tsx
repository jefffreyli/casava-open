import React from "react";
import { Button } from "@/components/ui/button";
import { ArrowClockwise } from "@phosphor-icons/react/dist/ssr";

interface RefreshButtonProps {
  onClick: () => void;
  isLoading: boolean;
}

export function RefreshButton({ onClick, isLoading }: RefreshButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="flex items-center gap-1"
      onClick={onClick}
      disabled={isLoading}
    >
      <ArrowClockwise
        className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
      />
      {isLoading ? "Refreshing..." : "Refresh Listings"}
    </Button>
  );
}
