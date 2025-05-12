"use client";

import Link from "next/link";
import { Rss, SlidersHorizontal, Plus, Edit3, Trash2 } from "lucide-react";
import { Feed } from "@/types/feed";
import { Button } from "@/components/ui/button";

interface FeedListProps {
  feeds: Feed[];
  onEdit: (feed: Feed) => void;
  onDelete: (feedId: string) => void;
  isLoading?: boolean;
}

export function FeedList({
  feeds,
  onEdit,
  onDelete,
  isLoading,
}: FeedListProps) {
  const formatDate = (dateString: string) => {
    if (!dateString) return "N/A";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return "Invalid Date";
    }
  };

  if (isLoading) {
    return <div className="text-center py-10">Loading your feeds...</div>;
  }

  return (
    <div className="border border-gray-200 bg-white rounded-lg overflow-hidden">
      {feeds.length > 0 ? (
        <div className="divide-y divide-gray-200">
          {feeds.map((feed) => (
            <div
              key={feed.id}
              className="px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between hover:bg-gray-50"
            >
              <div className="flex-grow mb-2 sm:mb-0">
                <h3 className="font-medium text-lg text-primary">
                  {feed.name}
                </h3>
                <p className="text-sm text-gray-600 break-all">
                  URL:{" "}
                  <a
                    href={feed.craigslistUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline text-orange-600"
                  >
                    {feed.craigslistUrl}
                  </a>
                </p>
                <p className="text-xs text-gray-500">
                  Source: {feed.source} | Last Updated:{" "}
                  {formatDate(feed.updatedAt)}
                </p>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                {/* Placeholder for view items, link to /explore filtered by this feed later */}
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/explore?feedId=${feed.id}`}>View Listings</Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(feed)}
                  aria-label={`Edit ${feed.name}`}
                >
                  <Edit3 className="h-4 w-4 text-gray-500 hover:text-orange-600" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(feed.id)}
                  aria-label={`Delete ${feed.name}`}
                >
                  <Trash2 className="h-4 w-4 text-gray-500 hover:text-red-600" />
                </Button>

                {/* <button
                  className="text-gray-400 hover:text-orange-500"
                  aria-label={`Settings for ${feed.name}`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button> */}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-6 py-10 text-center">
          <Rss className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500 font-medium text-lg">
            No feeds created yet.
          </p>
          <p className="text-gray-400 text-sm">
            Click "Create New Feed" to start monitoring Craigslist searches.
          </p>
        </div>
      )}
    </div>
  );
}
