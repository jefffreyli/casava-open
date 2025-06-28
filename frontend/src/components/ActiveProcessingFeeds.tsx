// frontend/src/components/feeds/ActiveProcessingFeeds.tsx
"use client";

import React from "react";
import { Feed, InitialScrapeStatusType } from "@/types/feed";
import { Progress } from "@/components/ui/progress";
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";
import logger from "@/utils/logger";

interface ActiveProcessingFeedsProps {
  feeds: Feed[];
}

const getStatusIconAndColor = (
  status?: InitialScrapeStatusType
): { icon: React.ReactNode; colorClass: string; showProgress: boolean } => {
  switch (status) {
    case "PENDING":
      return {
        icon: <ArrowPathIcon className="h-4 w-4 animate-spin" />,
        colorClass: "text-blue-500",
        showProgress: true,
      };
    case "FETCHING_LISTINGS":
    case "PROCESSING_LISTINGS":
    case "SAVING_LISTINGS":
      return {
        icon: <ArrowPathIcon className="h-4 w-4 animate-spin" />,
        colorClass: "text-blue-500",
        showProgress: true,
      };
    case "FAILED":
      return {
        icon: <ExclamationTriangleIcon className="h-4 w-4" />,
        colorClass: "text-red-500",
        showProgress: false,
      };
    case "COMPLETED": // Should ideally be filtered out before reaching here if component only shows active/failed
      return {
        icon: <CheckCircleIcon className="h-4 w-4" />,
        colorClass: "text-green-500",
        showProgress: false,
      };
    default:
      return { icon: null, colorClass: "text-gray-500", showProgress: false };
  }
};

export function ActiveProcessingFeeds({ feeds }: ActiveProcessingFeedsProps) {
  const activeFeeds = feeds.filter(
    (feed) =>
      feed.initialScrapeStatus &&
      !["COMPLETED", "NONE"].includes(feed.initialScrapeStatus)
  );

  if (activeFeeds.length === 0) {
    // logger.debug("[ActiveProcessingFeeds] No active feeds to display.");
    return null;
  }

  // logger.debug(`[ActiveProcessingFeeds] Rendering ${activeFeeds.length} active feeds.`);

  return (
    <div className="mb-6 p-4 border border-orange-200 bg-orange-50/50 rounded-lg">
      <h2 className="text-lg font-semibold text-orange-700 mb-3">
        Feeds Currently Processing
      </h2>
      <div className="space-y-3">
        {activeFeeds.map((feed) => {
          const { icon, colorClass, showProgress } = getStatusIconAndColor(
            feed.initialScrapeStatus
          );
          const progressValue = feed.initialScrapeProgress ?? 0;
          const displayMessage =
            feed.initialScrapeMessage ||
            (feed.initialScrapeStatus === "PENDING"
              ? "Queued..."
              : "Processing...");

          return (
            <div
              key={feed.id}
              className="p-3 bg-white rounded-md border border-gray-200 shadow-xs"
            >
              <div className="flex justify-between items-center mb-1">
                <span
                  className="font-medium text-gray-800 truncate"
                  title={feed.name}
                >
                  {feed.name}
                </span>
                <div className={`flex items-center gap-1.5 ${colorClass}`}>
                  {icon}
                  <span className="text-xs font-medium">
                    {feed.initialScrapeStatus?.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
              <p
                className="text-xs text-gray-500 mb-2 truncate"
                title={displayMessage}
              >
                {displayMessage}
              </p>
              {showProgress && (
                <Progress value={progressValue} className="h-1.5" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
