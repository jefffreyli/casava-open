"use client";

import { Facebook } from "lucide-react";
import { FeedSource } from "@/types/feed";

interface FeedOptionsProps {
  onSelectSource: (source: FeedSource) => void;
}

export function FeedOptions({ onSelectSource }: FeedOptionsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
      {/* Facebook */}
      <button
        onClick={() => onSelectSource("Facebook")}
        className="border border-gray-200 rounded-lg p-6 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer text-left"
        aria-label="Create Facebook RSS Feed"
      >
        <div className="flex items-center">
          <div className="h-10 w-10 bg-blue-600 text-white rounded-md flex items-center justify-center mr-4">
            <Facebook className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-medium">Facebook RSS Feed</h3>
        </div>
        <p className="mt-3 text-gray-600">
          Create RSS feeds from Facebook pages, groups, and profiles.
        </p>
      </button>

      {/* Craigslist */}
      <button
        onClick={() => onSelectSource("Craigslist")}
        className="border border-gray-200 rounded-lg p-6 hover:border-purple-500 hover:shadow-md transition-all cursor-pointer text-left"
        aria-label="Create Craigslist RSS Feed"
      >
        <div className="flex items-center">
          <div className="h-10 w-10 bg-purple-600 text-white rounded-md flex items-center justify-center mr-4">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-5-9h10v2H7z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium">Craigslist RSS Feed</h3>
        </div>
        <p className="mt-3 text-gray-600">
          Create RSS feeds from Craigslist listings and categories.
        </p>
      </button>
    </div>
  );
}
