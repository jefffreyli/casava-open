"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Feed } from "@/types/feed";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import logger from "@/utils/logger";
import { PlaceAutocomplete } from "@/components/explore/places-autocomplete";

interface FeedFormData {
  name: string;
  destination: string;
}

interface FeedFormProps {
  onSubmit: (feedData: FeedFormData) => void;
  onCancel: () => void;
  initialData?: Feed | null;
  isLoading?: boolean;
}

export function FeedForm({
  onSubmit,
  onCancel,
  initialData,
  isLoading,
}: FeedFormProps) {
  const [formData, setFormData] = useState<FeedFormData>({
    name: "",
    destination: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name,
        // The backend `createFeed` now uses destination, so we adapt.
        // We can derive a destination from the URL for editing if needed, but for now we clear it.
        destination: "", // User must re-select a destination for simplicity
      });
    } else {
      setFormData({ name: "", destination: "" });
    }
  }, [initialData]);

  const handlePlaceSelect = (place: google.maps.places.PlaceResult | null) => {
    setFormData((prev) => ({
      ...prev,
      destination: place?.formatted_address || "",
    }));
    if (place) setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim()) {
      setFormError("A name for your location is required.");
      return;
    }
    if (!formData.destination.trim()) {
      setFormError("Please select a location from the suggestions.");
      return;
    }

    logger.info(
      `[FeedForm] Submitting feed. Name: ${formData.name}, Destination: ${formData.destination}`
    );
    onSubmit(formData);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 p-4 border rounded-lg bg-white shadow"
    >
      <div>
        <Label htmlFor="feedName" className="text-sm font-medium">
          Location Name / Alias
        </Label>
        <Input
          id="feedName"
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="e.g., Downtown Seattle Sublets"
          required
          className="mt-1"
        />
        <p className="mt-1 text-xs text-gray-500">
          Give this search a memorable name.
        </p>
      </div>

      <div>
        <Label htmlFor="destination" className="text-sm font-medium">
          City or Area
        </Label>
        <PlaceAutocomplete
          onPlaceSelect={handlePlaceSelect}
          initialValue={formData.destination}
        />
        <p className="mt-1 text-xs text-gray-500">
          Start typing and select a city from the list.
        </p>
      </div>

      {formError && (
        <div
          id="form-error"
          className="mt-2 text-sm text-red-600 flex items-center gap-2"
        >
          <ExclamationTriangleIcon className="h-4 w-4" />
          {formError}
        </div>
      )}

      <div className="flex justify-end space-x-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading || !!formError}>
          {isLoading
            ? initialData
              ? "Saving..."
              : "Creating..."
            : initialData
            ? "Save Changes"
            : "Add Location"}
        </Button>
      </div>
    </form>
  );
}
