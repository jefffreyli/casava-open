"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TooltipProps {
  children: React.ReactNode;
}

export function Tooltip({ children }: TooltipProps) {
  return <>{children}</>;
}

export const TooltipProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => <>{children}</>;

interface TooltipTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export const TooltipTrigger = ({ children, asChild }: TooltipTriggerProps) => (
  <>{children}</>
);

interface TooltipContentProps {
  children: React.ReactNode;
  className?: string;
}

export const TooltipContent = ({
  children,
  className,
}: TooltipContentProps) => (
  <div
    className={cn(
      "absolute z-50 px-2 py-1 text-sm text-white bg-gray-900 rounded shadow-lg whitespace-nowrap",
      "bottom-full left-1/2 -translate-x-1/2 mb-2",
      className
    )}
    role="tooltip"
  >
    {children}
    <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 left-1/2 -translate-x-1/2 -bottom-1" />
  </div>
);
