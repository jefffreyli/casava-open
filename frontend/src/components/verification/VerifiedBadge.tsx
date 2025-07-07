"use client";

import React from "react";
import { CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface VerifiedBadgeProps {
  isVerified: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  showTooltip?: boolean;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  isVerified,
  size = "md",
  className,
  showTooltip = true,
}) => {
  if (!isVerified) {
    return null;
  }

  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  return (
    <div
      className={cn("inline-flex items-center", className)}
      title={showTooltip ? "Verified user - Phone number confirmed" : undefined}
    >
      <CheckCircle
        className={cn("text-blue-500 fill-current", sizeClasses[size])}
        aria-label="Verified user"
      />
    </div>
  );
};
