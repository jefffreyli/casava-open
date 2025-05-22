"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Feed } from "@/types/feed";
import { validateCraigslistUrl } from "@/utils/urlValidation";
import { AlertCircle } from "lucide-react";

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
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCraigslistUrl(initialData.craigslistUrl);
    } else {
      setName("");
      setCraigslistUrl("");
    }
  }, [initialData]);

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newUrl = e.target.value;
    setCraigslistUrl(newUrl);

    // Clear error when user starts typing
    if (urlError) {
      setUrlError(null);
    }

    // Only validate if URL is not empty
    if (newUrl.trim()) {
      const validation = validateCraigslistUrl(newUrl);
      if (!validation.isValid) {
        setUrlError(validation.error || "Invalid URL");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate name
    if (!name.trim()) {
      return;
    }

    // Validate URL
    const validation = validateCraigslistUrl(craigslistUrl);
    if (!validation.isValid) {
      setUrlError(validation.error || "Invalid URL");
      return;
    }

    // Use sanitized URL if available
    const finalUrl = validation.sanitizedUrl || craigslistUrl;

    onSubmit({
      name: name.trim(),
      craigslistUrl: finalUrl,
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
        <div className="relative">
          <Input
            id="craigslistUrl"
            type="url"
            value={craigslistUrl}
            onChange={handleUrlChange}
            placeholder="https://sfbay.craigslist.org/search/sub"
            required
            className={`mt-1 ${urlError ? "border-red-500 pr-10" : ""}`}
            aria-invalid={!!urlError}
            aria-describedby={urlError ? "url-error" : undefined}
          />
          {urlError && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <AlertCircle className="h-5 w-5 text-red-500" />
            </div>
          )}
        </div>
        {urlError && (
          <p id="url-error" className="mt-1 text-sm text-red-500">
            {urlError}
          </p>
        )}
        <p className="mt-1 text-xs text-gray-500">
          Enter a valid Craigslist search URL (e.g.,
          https://sfbay.craigslist.org/search/sub)
        </p>
      </div>
      <div className="flex justify-end space-x-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading || !!urlError}>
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
