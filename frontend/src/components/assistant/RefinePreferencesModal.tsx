"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SparklesIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPreferences } from "@/components/assistant/PreferencesModal";

interface RefinePreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (preferences: UserPreferences) => void;
  currentPreferences: UserPreferences | null;
}

const PRIORITY_CARDS = [
  { id: "price", label: "Price", description: "Best value for money" },
  { id: "location", label: "Location", description: "Prime neighborhood" },
  { id: "amenities", label: "Amenities", description: "Features & facilities" },
  { id: "vibe", label: "Vibe", description: "Atmosphere & community" },
];

export function RefinePreferencesModal({
  isOpen,
  onClose,
  onUpdate,
  currentPreferences,
}: RefinePreferencesModalProps) {
  const [formData, setFormData] = useState({
    budget: "",
    bedrooms: 1 as number | "studio",
    bathrooms: 1,
    lifestyle: "",
    priorities: [...PRIORITY_CARDS.map((card) => card.id)],
  });

  useEffect(() => {
    if (currentPreferences) {
      setFormData({
        budget: currentPreferences.budget?.max?.toString() || "",
        bedrooms:
          currentPreferences.bedrooms === 0
            ? "studio"
            : currentPreferences.bedrooms || 1,
        bathrooms: currentPreferences.bathrooms || 1,
        lifestyle: Array.isArray(currentPreferences.lifestyle)
          ? currentPreferences.lifestyle.join(", ")
          : currentPreferences.lifestyle || "",
        priorities: currentPreferences.priorities || [
          ...PRIORITY_CARDS.map((card) => card.id),
        ],
      });
    }
  }, [currentPreferences]);

  const handleStepperChange = (
    field: "bedrooms" | "bathrooms",
    increment: boolean
  ) => {
    setFormData((prev) => {
      if (field === "bedrooms") {
        const currentValue = prev.bedrooms;
        if (increment) {
          const newValue =
            currentValue === "studio" ? 1 : (currentValue as number) + 1;
          return { ...prev, bedrooms: Math.min(10, newValue) };
        } else {
          const currentNumericValue =
            currentValue === "studio" ? 0 : (currentValue as number);
          const newValue =
            currentNumericValue <= 1 ? "studio" : currentNumericValue - 1;
          return { ...prev, bedrooms: newValue };
        }
      } else {
        const currentValue = prev[field];
        const newValue = increment ? currentValue + 1 : currentValue - 1;
        return { ...prev, [field]: Math.max(1, Math.min(10, newValue)) };
      }
    });
  };

  const handlePriorityMove = (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= formData.priorities.length) return;

    const newPriorities = [...formData.priorities];
    [newPriorities[index], newPriorities[newIndex]] = [
      newPriorities[newIndex],
      newPriorities[index],
    ];

    setFormData((prev) => ({ ...prev, priorities: newPriorities }));
  };

  const handleSubmit = () => {
    const preferences: UserPreferences = {
      budget: {
        min: 0,
        max: Math.min(parseFloat(formData.budget) || 3000, 50000),
      },
      bedrooms: formData.bedrooms === "studio" ? 0 : formData.bedrooms,
      bathrooms: formData.bathrooms,
      lifestyle: formData.lifestyle
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      priorities: formData.priorities,
      moveInDate:
        currentPreferences?.moveInDate ||
        new Date().toISOString().split("T")[0],
      duration: currentPreferences?.duration || "flexible",
      city: currentPreferences?.city || "Seattle, WA, USA",
    };

    onUpdate(preferences);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refine Your Preferences</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
          {/* Left Column - Basic Details */}
          <div>
            <h3 className="text-lg font-medium mb-3">Basic Details</h3>

            <div className="space-y-4">
              {/* Budget */}
              <div>
                <Label htmlFor="budget">Maximum Monthly Rent</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                    $
                  </span>
                  <Input
                    id="budget"
                    type="number"
                    placeholder="2500"
                    value={formData.budget}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        budget: e.target.value,
                      }))
                    }
                    className="pl-8"
                  />
                </div>
              </div>

              {/* Bedrooms & Bathrooms */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Bedrooms</Label>
                  <div className="flex items-center space-x-2 mt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStepperChange("bedrooms", false)}
                      className="h-8 w-8 p-0"
                      disabled={formData.bedrooms === "studio"}
                    >
                      -
                    </Button>
                    <span className="text-sm w-10 text-center">
                      {formData.bedrooms === "studio"
                        ? "Studio"
                        : formData.bedrooms}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStepperChange("bedrooms", true)}
                      className="h-8 w-8 p-0"
                      disabled={
                        typeof formData.bedrooms === "number" &&
                        formData.bedrooms >= 10
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div>
                  <Label>Bathrooms</Label>
                  <div className="flex items-center space-x-2 mt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStepperChange("bathrooms", false)}
                      className="h-8 w-8 p-0"
                      disabled={formData.bathrooms <= 1}
                    >
                      -
                    </Button>
                    <span className="text-sm w-10 text-center">
                      {formData.bathrooms}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleStepperChange("bathrooms", true)}
                      className="h-8 w-8 p-0"
                      disabled={formData.bathrooms >= 10}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Priorities */}
          <div>
            <h3 className="text-lg font-medium mb-3">Priorities</h3>
            <Label className="text-sm text-gray-600 mb-2 block">
              What matters most? (Drag to reorder)
            </Label>
            <div className="space-y-2">
              {formData.priorities.map((priorityId, index) => {
                const card = PRIORITY_CARDS.find((c) => c.id === priorityId);
                if (!card) return null;

                return (
                  <div
                    key={card.id}
                    className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary-light text-primary text-xs">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium">{card.label}</h4>
                      <p className="text-xs text-gray-600">
                        {card.description}
                      </p>
                    </div>
                    <div className="flex flex-col space-y-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handlePriorityMove(index, "up")}
                        disabled={index === 0}
                        className="h-5 w-5 p-0"
                      >
                        <ChevronUpIcon className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handlePriorityMove(index, "down")}
                        disabled={index === formData.priorities.length - 1}
                        className="h-5 w-5 p-0"
                      >
                        <ChevronDownIcon className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full Width Lifestyle Section */}
        <div className="mt-6 pt-6 border-t">
          <Label htmlFor="lifestyle">
            Describe your ideal living situation
          </Label>
          <textarea
            id="lifestyle"
            value={formData.lifestyle}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, lifestyle: e.target.value }))
            }
            placeholder="I'm a nurse working night shifts, so I need a quiet building..."
            className="w-full h-24 mt-2 p-3 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
            maxLength={500}
          />
          <div className="flex justify-between mt-1">
            <p className="text-xs text-gray-500">
              Tell us about your work, lifestyle, and what matters to you
            </p>
            <p className="text-xs text-gray-500">
              {formData.lifestyle.length}/500
            </p>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="bg-primary hover:bg-primary-dark text-white"
          >
            <SparklesIcon className="mr-2 h-4 w-4" />
            Update Preferences
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
