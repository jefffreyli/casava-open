"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

interface LoadingStatusModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void; // Required to control the dialog state
  statusMessage: string;
  subMessage?: string;
}

export function LoadingStatusModal({
  isOpen,
  onOpenChange,
  statusMessage,
  subMessage,
}: LoadingStatusModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md [&>button]:hidden"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {" "}
        <div className="flex flex-col items-center justify-center p-6 text-center">
          <ArrowPathIcon className="h-12 w-12 text-orange-500 animate-spin mb-4" />
          {/* DialogTitle and DialogDescription can be used for better accessibility and structure */}
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-gray-900 mb-2">
              {statusMessage}
            </DialogTitle>
          </DialogHeader>
          {subMessage && (
            <DialogDescription className="text-sm text-gray-500">
              {subMessage}
            </DialogDescription>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
