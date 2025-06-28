"use client";

import React from "react";
import { Feed } from "@/types/feed";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

interface FeedFilterProps {
  feeds: Feed[];
  selectedFeed: Feed | null;
  onFeedSelect: (feed: Feed | null) => void;
  onDelete?: (feedId: string) => Promise<void>;
  isLoading?: boolean;
}

export function FeedFilter({
  feeds,
  selectedFeed,
  onFeedSelect,
  isLoading,
}: FeedFilterProps) {
  const handleValueChange = (value: string) => {
    if (value === "all") {
      onFeedSelect(null); // "All Listings" selected
    } else {
      const feed = feeds.find((f) => f.id === value) || null;
      onFeedSelect(feed);
    }
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
      <div className="flex items-center justify-between mb-2">
        <Label
          htmlFor="feed-select"
          className="text-lg font-semibold text-gray-900"
        >
          Filter by Feed
        </Label>
        {isLoading && (
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
        )}
      </div>
      <Select
        value={selectedFeed?.id || "all"} // Use "all" as a special value for no selection
        onValueChange={handleValueChange}
        disabled={isLoading || feeds.length === 0}
      >
        <SelectTrigger id="feed-select" className="w-full">
          <SelectValue
            placeholder={isLoading ? "Loading feeds..." : "Select a feed"}
          />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All My Listings</SelectItem>
          {feeds.map((feed) => (
            <SelectItem key={feed.id} value={feed.id}>
              {feed.name} {/* Display the alias */}
            </SelectItem>
          ))}
          {feeds.length === 0 && !isLoading && (
            <div className="p-2 text-sm text-gray-500 text-center">
              No feeds created yet.
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
