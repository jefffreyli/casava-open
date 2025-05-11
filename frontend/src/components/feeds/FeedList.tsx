"use client";

import Link from "next/link";
import { Rss, SlidersHorizontal, Plus } from "lucide-react";
import { Feed } from "@/types/feed";

interface FeedListProps {
  feeds: Feed[];
}

export function FeedList({ feeds }: FeedListProps) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
        <h2 className="text-lg font-medium flex items-center">
          <Rss className="h-5 w-5 mr-2 text-orange-500" />
          Your RSS Feeds
        </h2>
        <Link
          href="/create-new-feed"
          className="inline-flex items-center text-sm bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded-md"
        >
          <Plus className="h-4 w-4 mr-1" />
          New Feed
        </Link>
      </div>

      {feeds.length > 0 ? (
        <div className="divide-y divide-gray-200">
          {feeds.map((feed) => (
            <div
              key={feed.id}
              className="px-6 py-4 flex items-center justify-between hover:bg-gray-50"
            >
              <div>
                <h3 className="font-medium">{feed.name}</h3>
                <p className="text-sm text-gray-500">Source: {feed.source}</p>
              </div>
              <div className="flex items-center">
                <span className="text-sm text-gray-500 mr-4">
                  Updated {feed.updatedAt}
                </span>
                <button
                  className="text-gray-400 hover:text-orange-500"
                  aria-label={`Settings for ${feed.name}`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-6 py-10 text-center">
          <p className="text-gray-500">No feeds created yet</p>
          <Link
            href="/create-new-feed"
            className="mt-4 inline-flex items-center text-orange-600 hover:text-orange-700"
          >
            <Plus className="h-4 w-4 mr-1" />
            Create your first feed
          </Link>
        </div>
      )}
    </div>
  );
}
