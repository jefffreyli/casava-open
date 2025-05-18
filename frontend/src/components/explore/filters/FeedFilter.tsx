import React from "react";
import { Feed } from "@/types/feed";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface FeedFilterProps {
  feeds: Feed[];
  selectedFeed: Feed | null;
  onFeedSelect: (feed: Feed | null) => void;
  isLoading?: boolean;
}

const FeedFilter: React.FC<FeedFilterProps> = ({
  feeds,
  selectedFeed,
  onFeedSelect,
  isLoading = false,
}) => {
  const handleFeedClick = (feed: Feed) => {
    if (selectedFeed?.id === feed.id) {
      onFeedSelect(null); // Deselect if already selected
    } else {
      onFeedSelect(feed);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <Label className="text-sm font-medium text-gray-900">Feeds</Label>
        {selectedFeed && (
          <button
            onClick={() => onFeedSelect(null)}
            className="text-xs text-gray-500 hover:text-gray-700"
          >
            Clear
          </button>
        )}
      </div>

      <ScrollArea className="h-[200px] pr-4">
        <div className="space-y-1">
          {isLoading ? (
            <div className="flex items-center justify-center h-20">
              <div className="h-5 w-5 rounded-full border-2 border-t-primary border-r-primary border-b-primary-light border-l-primary-light animate-spin"></div>
            </div>
          ) : feeds.length === 0 ? (
            <div className="text-center py-4 text-sm text-gray-500">
              No feeds available
            </div>
          ) : (
            feeds.map((feed) => (
              <button
                key={feed.id}
                onClick={() => handleFeedClick(feed)}
                className={cn(
                  "w-full text-left px-3 py-2 rounded-md transition-colors",
                  "hover:bg-orange-50 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2",
                  selectedFeed?.id === feed.id
                    ? "bg-orange-50 text-orange-700"
                    : "text-gray-700"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium truncate">
                    {feed.name}
                  </span>
                  <span className="text-xs text-gray-400 ml-2">
                    {feed.source}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default FeedFilter;
