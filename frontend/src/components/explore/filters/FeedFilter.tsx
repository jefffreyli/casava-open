import React from "react";
import { Feed } from "@/types/feed";

interface FeedFilterProps {
  feeds: Feed[];
  selectedFeeds: number[];
  onChange: (ids: number[]) => void;
}

const FeedFilter: React.FC<FeedFilterProps> = ({
  feeds,
  selectedFeeds,
  onChange,
}) => {
  const handleToggle = (id: number) => {
    if (selectedFeeds.includes(id)) {
      onChange(selectedFeeds.filter((fid) => fid !== id));
    } else {
      onChange([...selectedFeeds, id]);
    }
  };

  return (
    <div className="bg-muted/5 rounded-lg">
      <div className="text-sm text-base font-medium mb-3">Feeds</div>
      <div className="flex flex-col gap-2 max-h-36 overflow-y-auto">
        {feeds.map((feed) => (
          <label
            key={feed.id}
            className={`flex items-center gap-2 px-2 py-2 rounded-md transition-colors cursor-pointer hover:bg-orange-50 ${
              selectedFeeds.includes(feed.id) ? "bg-orange-50" : ""
            }`}
          >
            <input
              type="checkbox"
              checked={selectedFeeds.includes(feed.id)}
              onChange={() => handleToggle(feed.id)}
              className="accent-orange-500 h-5 w-5 rounded border-gray-300 focus:ring-0 focus:outline-none transition-shadow"
              aria-label={`Toggle feed ${feed.name}`}
            />
            <span
              className={`text-sm font-medium ${
                selectedFeeds.includes(feed.id)
                  ? "text-orange-600"
                  : "text-gray-700"
              }`}
            >
              {feed.name}
            </span>
            <span className="ml-2 text-xs text-gray-400">{feed.source}</span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default FeedFilter;
