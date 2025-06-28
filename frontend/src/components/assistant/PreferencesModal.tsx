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
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { XMarkIcon } from "@heroicons/react/24/outline";

interface PreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPreferences: any;
  onUpdate: (preferences: any) => void;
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
  const [preferences, setPreferences] = useState<any>({
    budget: { min: 800, max: 3000 },
    bedrooms: "1",
    lifestyle: [],
    priorities: [],
    location: "",
    moveInDate: "",
    leaseDuration: "",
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
    setPreferences((prev: any) => ({
      ...prev,
      lifestyle: prev.lifestyle.includes(option)
        ? prev.lifestyle.filter((l: string) => l !== option)
        : [...prev.lifestyle, option],
    }));
  };

  const togglePriority = (option: string) => {
    setPreferences((prev: any) => ({
      ...prev,
      priorities: prev.priorities.includes(option)
        ? prev.priorities.filter((p: string) => p !== option)
        : [...prev.priorities, option],
    }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refine Your Preferences</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Budget Range */}
          <div className="space-y-2">
            <Label>Monthly Budget</Label>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Slider
                  value={[preferences.budget.min, preferences.budget.max]}
                  onValueChange={([min, max]) =>
                    setPreferences((prev: any) => ({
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
            <div className="flex gap-2">
              {["Studio", "1", "2", "3", "4+"].map((option) => (
                <Button
                  key={option}
                  variant={
                    preferences.bedrooms === option ? "default" : "outline"
                  }
                  size="sm"
                  onClick={() =>
                    setPreferences((prev: any) => ({
                      ...prev,
                      bedrooms: option,
                    }))
                  }
                >
                  {option}
                </Button>
              ))}
            </div>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label htmlFor="location">Preferred Location/Neighborhood</Label>
            <Input
              id="location"
              value={preferences.location || ""}
              onChange={(e) =>
                setPreferences((prev: any) => ({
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
                setPreferences((prev: any) => ({
                  ...prev,
                  moveInDate: e.target.value,
                }))
              }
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
                    preferences.priorities?.length >= 3 &&
                    !preferences.priorities?.includes(option)
                      ? "opacity-50 cursor-not-allowed"
                      : ""
                  }`}
                  onClick={() => {
                    if (
                      preferences.priorities?.length < 3 ||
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
            {preferences.priorities?.length >= 3 && (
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
