"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Feed } from "@/types/feed";
import { validateCraigslistUrl } from "@/utils/urlValidation"; // Keep for CL
import { AlertCircle } from "lucide-react";
import logger from "@/utils/logger"; // Import logger

interface FeedFormProps {
  onSubmit: (
    // Omit source as backend will determine it
    feedData: Omit<
      Feed,
      | "id"
      | "updatedAt"
      | "createdAt"
      | "source"
      | "userId"
      | "initialScrapeStatus"
      | "initialScrapeProgress"
      | "initialScrapeMessage"
      | "cronEnabled"
      | "cronSchedule"
      | "lastScrapedAt"
      | "nextScrapeAt"
      | "scrapeStatus"
      | "lastScrapeError"
    >
  ) => void;
  onCancel: () => void;
  initialData?: Feed | null;
  isLoading?: boolean;
}

// Basic URL validation (can be expanded)
const isValidHttpUrl = (string: string) => {
  let url;
  try {
    url = new URL(string);
  } catch (_) {
    return false;
  }
  return url.protocol === "http:" || url.protocol === "https:";
};

export function FeedForm({
  onSubmit,
  onCancel,
  initialData,
  isLoading,
}: FeedFormProps) {
  const [name, setName] = useState("");
  const [feedUrl, setFeedUrl] = useState(""); // Changed from craigslistUrl to generic feedUrl
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setFeedUrl(initialData.craigslistUrl); // Assuming craigslistUrl field holds the general feed URL
    } else {
      setName("");
      setFeedUrl("");
    }
  }, [initialData]);

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newUrl = e.target.value;
    setFeedUrl(newUrl);
    setUrlError(null); // Clear error on change

    if (newUrl.trim()) {
      if (!isValidHttpUrl(newUrl)) {
        setUrlError(
          "Please enter a valid web URL (starting with http or https)."
        );
      } else if (newUrl.includes("craigslist.org")) {
        // Apply Craigslist specific validation if it's a CL URL
        const clValidation = validateCraigslistUrl(newUrl);
        if (!clValidation.isValid) {
          setUrlError(clValidation.error || "Invalid Craigslist URL format.");
        }
      } else if (newUrl.includes("facebook.com/groups/")) {
        // Basic check for Facebook group URL pattern
        // More specific validation can be added if needed
        // For now, isValidHttpUrl covers the basic structure.
      } else {
        // Could add checks for other supported source types here
        // For now, a generic valid URL is accepted if not Craigslist or Facebook.
        // Backend will ultimately determine compatibility.
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null); // Clear previous errors

    if (!name.trim()) {
      // Basic name validation, can be enhanced
      logger.warn("[FeedForm] Name is required.");
      // Optionally set a name error state to display to user
      return;
    }

    if (!feedUrl.trim()) {
      setUrlError("Feed URL is required.");
      return;
    }

    if (!isValidHttpUrl(feedUrl)) {
      setUrlError(
        "Please enter a valid web URL (starting with http or https)."
      );
      return;
    }

    let finalUrl = feedUrl;
    // If it's a Craigslist URL, use the sanitized version if validation passed
    if (feedUrl.includes("craigslist.org")) {
      const clValidation = validateCraigslistUrl(feedUrl);
      if (!clValidation.isValid) {
        setUrlError(clValidation.error || "Invalid Craigslist URL format.");
        return;
      }
      finalUrl = clValidation.sanitizedUrl || feedUrl;
    }
    // For Facebook, we pass the URL as is for now. Backend handles source determination.

    logger.info(
      `[FeedForm] Submitting feed. Name: ${name.trim()}, URL: ${finalUrl}`
    );
    onSubmit({
      name: name.trim(),
      craigslistUrl: finalUrl, // Keep DTO field name as craigslistUrl for now as backend service expects it
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 p-4 border rounded-lg bg-white shadow"
    >
      <div>
        <Label htmlFor="feedName" className="text-sm font-medium">
          Feed Name / Alias
        </Label>
        <Input
          id="feedName"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Downtown Apartments, FB Housing Group"
          required
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="feedUrl" className="text-sm font-medium">
          Source URL (Craigslist Search or Facebook Group)
        </Label>
        <div className="relative">
          <Input
            id="feedUrl"
            type="url"
            value={feedUrl}
            onChange={handleUrlChange}
            placeholder="https://*.craigslist.org/search/... or https://facebook.com/groups/..."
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
          Enter a valid Craigslist search URL or a Facebook Group URL.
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
