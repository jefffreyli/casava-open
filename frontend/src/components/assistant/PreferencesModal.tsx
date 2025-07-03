import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { XMarkIcon as X } from "@heroicons/react/24/outline";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface UserPreferences {
  budget: { min: number; max: number };
  bedrooms: number;
  bathrooms: number;
  city: string;
  location?: string;
  lifestyle?: string[];
  priorities?: string[];
  moveInDate?: string;
  duration?: string;
  additionalRequirements?: string;
}

interface PreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPreferences: UserPreferences;
  onUpdate: (preferences: UserPreferences) => void;
}

const lifestyleOptions = [
  "Night Owl",
  "Early Bird",
  "Pet Friendly",
  "420 Friendly",
  "Social",
  "Quiet",
  "Student",
  "Professional",
  "LGBTQ+ Friendly",
];

const priorityOptions = [
  "Price",
  "Location",
  "Safety",
  "Amenities",
  "Commute Time",
  "Pet-Friendly",
  "Parking",
  "Natural Light",
];

export function PreferencesModal({
  isOpen,
  onClose,
  currentPreferences,
  onUpdate,
}: PreferencesModalProps) {
  const [preferences, setPreferences] = useState<UserPreferences>({
    budget: { min: 800, max: 3000 },
    bedrooms: 1,
    bathrooms: 1,
    city: "",
    lifestyle: [],
    priorities: [],
    location: "",
    moveInDate: "",
    duration: "",
    additionalRequirements: "",
  });

  useEffect(() => {
    if (currentPreferences) {
      setPreferences(currentPreferences);
    }
  }, [currentPreferences]);

  const handleSave = () => {
    onUpdate(preferences);
    onClose();
  };

  const toggleLifestyle = (option: string) => {
    setPreferences((prev) => ({
      ...prev,
      lifestyle: prev.lifestyle?.includes(option)
        ? prev.lifestyle.filter((l: string) => l !== option)
        : [...(prev.lifestyle || []), option],
    }));
  };

  const togglePriority = (option: string) => {
    setPreferences((prev) => ({
      ...prev,
      priorities: prev.priorities?.includes(option)
        ? prev.priorities.filter((p: string) => p !== option)
        : [...(prev.priorities || []), option],
    }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refine Your Preferences</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* City Display */}
          {preferences.city && (
            <div className="bg-primary-light border border-primary-light rounded-lg p-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700">City:</span>
                <span className="text-sm font-semibold text-primary-dark">
                  {preferences.city}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Your search is focused on {preferences.city}
              </p>
            </div>
          )}

          {/* Budget Range */}
          <div className="space-y-2">
            <Label>Monthly Budget</Label>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Slider
                  value={[preferences.budget.min, preferences.budget.max]}
                  onValueChange={([min, max]) =>
                    setPreferences((prev) => ({
                      ...prev,
                      budget: { min, max },
                    }))
                  }
                  max={5000}
                  min={500}
                  step={100}
                  className="mt-2"
                />
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-mono">${preferences.budget.min}</span>
                <span>-</span>
                <span className="font-mono">${preferences.budget.max}</span>
              </div>
            </div>
          </div>

          {/* Bedrooms */}
          <div className="space-y-2">
            <Label>Bedrooms</Label>
            <Select
              value={preferences.bedrooms?.toString() || ""}
              onValueChange={(value) =>
                setPreferences((prev) => ({
                  ...prev,
                  bedrooms: value === "0" ? 0 : Number(value),
                }))
              }
            >
              <SelectTrigger id="bedrooms">
                <SelectValue placeholder="Select bedrooms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Studio</SelectItem>
                {[1, 2, 3, 4, 5].map((num) => (
                  <SelectItem key={num} value={num.toString()}>
                    {num}
                    {num === 5 ? "+" : ""} bedroom{num > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Bathrooms */}
          <div className="space-y-2">
            <Label htmlFor="bathrooms">Bathrooms</Label>
            <Select
              value={preferences.bathrooms?.toString() || ""}
              onValueChange={(value) =>
                setPreferences((prev) => ({
                  ...prev,
                  bathrooms: Number(value),
                }))
              }
            >
              <SelectTrigger id="bathrooms">
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 bathroom</SelectItem>
                {[2, 3, 4].map((num) => (
                  <SelectItem key={num} value={num.toString()}>
                    {num} bathrooms
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label htmlFor="location">Preferred Location/Neighborhood</Label>
            <Input
              id="location"
              value={preferences.location || ""}
              onChange={(e) =>
                setPreferences((prev) => ({
                  ...prev,
                  location: e.target.value,
                }))
              }
              placeholder="e.g., Capitol Hill, Near UW, Downtown..."
            />
          </div>

          {/* Move-in Date */}
          <div className="space-y-2">
            <Label htmlFor="moveInDate">Move-in Date</Label>
            <Input
              id="moveInDate"
              type="date"
              value={preferences.moveInDate || ""}
              onChange={(e) =>
                setPreferences((prev) => ({
                  ...prev,
                  moveInDate: e.target.value,
                }))
              }
            />
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <Label htmlFor="duration">Lease Duration</Label>
            <Select
              value={preferences.duration || ""}
              onValueChange={(value) =>
                setPreferences((prev) => ({
                  ...prev,
                  duration: value,
                }))
              }
            >
              <SelectTrigger id="duration">
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1-3 months">1-3 months</SelectItem>
                <SelectItem value="3-6 months">3-6 months</SelectItem>
                <SelectItem value="6-12 months">6-12 months</SelectItem>
                <SelectItem value="12+ months">12+ months</SelectItem>
                <SelectItem value="flexible">Flexible</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Additional Requirements */}
          <div className="space-y-2">
            <Label htmlFor="additional">Additional Requirements</Label>
            <Input
              id="additional"
              value={preferences.additionalRequirements || ""}
              onChange={(e) =>
                setPreferences((prev) => ({
                  ...prev,
                  additionalRequirements: e.target.value,
                }))
              }
              placeholder="e.g., Must allow cats, need parking, quiet neighborhood..."
            />
          </div>

          {/* Lifestyle */}
          <div className="space-y-2">
            <Label>Lifestyle Preferences</Label>
            <div className="flex flex-wrap gap-2">
              {lifestyleOptions.map((option) => (
                <Badge
                  key={option}
                  variant={
                    preferences.lifestyle?.includes(option)
                      ? "default"
                      : "outline"
                  }
                  className="cursor-pointer"
                  onClick={() => toggleLifestyle(option)}
                >
                  {preferences.lifestyle?.includes(option) && (
                    <X className="w-3 h-3 mr-1" />
                  )}
                  {option}
                </Badge>
              ))}
            </div>
          </div>

          {/* Priorities */}
          <div className="space-y-2">
            <Label>What matters most? (Select up to 3)</Label>
            <div className="flex flex-wrap gap-2">
              {priorityOptions.map((option) => (
                <Badge
                  key={option}
                  variant={
                    preferences.priorities?.includes(option)
                      ? "default"
                      : "outline"
                  }
                  className={`cursor-pointer ${
                    (preferences.priorities?.length ?? 0) >= 3 &&
                    !preferences.priorities?.includes(option)
                      ? "opacity-50 cursor-not-allowed"
                      : ""
                  }`}
                  onClick={() => {
                    if (
                      (preferences.priorities?.length ?? 0) < 3 ||
                      preferences.priorities?.includes(option)
                    ) {
                      togglePriority(option);
                    }
                  }}
                >
                  {preferences.priorities?.includes(option) && (
                    <X className="w-3 h-3 mr-1" />
                  )}
                  {option}
                </Badge>
              ))}
            </div>
            {(preferences.priorities?.length ?? 0) >= 3 && (
              <p className="text-sm text-gray-500">
                Maximum 3 priorities selected
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Update Preferences</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
