import React from "react";
import { Button } from "@/components/ui/button";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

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
      <ArrowPathIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
      {isLoading ? "Refreshing..." : "Refresh Listings"}
    </Button>
  );
}
