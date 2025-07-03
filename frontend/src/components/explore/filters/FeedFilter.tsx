import React from "react";
import { Feed } from "@/types/feed";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { TrashIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";

interface FeedFilterProps {
  feeds: Feed[];
  selectedFeed: Feed | null;
  onFeedSelect: (feed: Feed | null) => void;
  onDelete?: (feedId: string) => Promise<void>;
  isLoading?: boolean;
}

const FeedFilter: React.FC<FeedFilterProps> = ({
  feeds,
  selectedFeed,
  onFeedSelect,
  onDelete,
  isLoading = false,
}) => {
  const handleFeedClick = (feed: Feed) => {
    if (selectedFeed?.id === feed.id) {
      onFeedSelect(null); // Deselect if already selected
    } else {
      onFeedSelect(feed);
    }
  };

  const handleDelete = (e: React.MouseEvent, feedId: string) => {
    e.stopPropagation(); // Prevent feed selection when clicking delete
    onDelete?.(feedId);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <Label className="text-sm font-medium text-gray-900">
          Your Locations
        </Label>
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
              No locations added yet
            </div>
          ) : (
            feeds.map((feed) => (
              <button
                key={feed.id}
                onClick={() => handleFeedClick(feed)}
                className={cn(
                  "w-full text-left px-3 py-2 rounded-md transition-colors group",
                  "hover:bg-primary-light focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                  selectedFeed?.id === feed.id
                    ? "bg-primary-light text-primary-dark"
                    : "text-gray-700"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium truncate block">
                      {feed.name}
                    </span>
                    <span className="text-xs text-gray-400 truncate block">
                      {feed.craigslistUrl}
                    </span>
                  </div>
                  {onDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => handleDelete(e, feed.id)}
                    >
                      <TrashIcon className="h-4 w-4 text-gray-400 hover:text-red-500" />
                    </Button>
                  )}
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
