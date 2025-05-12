"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Feed } from "@/types/feed";

interface FeedFormProps {
  onSubmit: (
    feedData: Omit<Feed, "id" | "updatedAt" | "createdAt" | "source">
  ) => void;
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
  const [name, setName] = useState("");
  const [craigslistUrl, setCraigslistUrl] = useState("");
  // Assuming sourceType is 'craigslist' for now as per user's current focus
  const sourceType = "Craigslist";

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCraigslistUrl(initialData.craigslistUrl);
    } else {
      setName("");
      setCraigslistUrl("");
    }
  }, [initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Basic validation
    if (!name.trim() || !craigslistUrl.trim()) {
      alert("Feed name and URL cannot be empty."); // Replace with better UI feedback
      return;
    }
    // The `id` will be assigned by the backend for new feeds.
    // `updatedAt` and `createdAt` are also handled by backend.
    // `source` is derived from sourceType for display or further logic.
    onSubmit({
      name,
      craigslistUrl,
      // userId will be handled by the parent component or context
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 p-4 border rounded-lg bg-white shadow"
    >
      <div>
        <Label htmlFor="feedName" className="text-sm font-medium">
          Feed Name
        </Label>
        <Input
          id="feedName"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Downtown Apartments"
          required
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="craigslistUrl" className="text-sm font-medium">
          Craigslist Search URL
        </Label>
        <Input
          id="craigslistUrl"
          type="url"
          value={craigslistUrl}
          onChange={(e) => setCraigslistUrl(e.target.value)}
          placeholder="https://sfbay.craigslist.org/search/sub"
          required
          className="mt-1"
        />
      </div>
      {/* Hidden sourceType or make it selectable if supporting more than Craigslist */}
      {/* <input type="hidden" value={sourceType} /> */}
      <div className="flex justify-end space-x-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading
            ? initialData
              ? "Saving..."
              : "Creating..."
            : initialData
            ? "Save Changes"
            : "Create Feed"}
        </Button>
      </div>
    </form>
  );
}
