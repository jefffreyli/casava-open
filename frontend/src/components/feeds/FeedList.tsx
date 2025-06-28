// frontend/src/components/feeds/FeedList.tsx
"use client";

import Link from "next/link";
import {
  RssIcon,
  PencilIcon,
  TrashIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";
import { Feed, InitialScrapeStatusType } from "@/types/feed";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import logger from "@/utils/logger";

const getInitialScrapeDisplayInfo = (
  feed: Feed
): {
  icon?: React.ReactNode;
  message?: string;
  actionsDisabled: boolean;
  showProgress: boolean;
} => {
  const status = feed.initialScrapeStatus;
  const progress = feed.initialScrapeProgress;

  switch (status) {
    case "PENDING":
      return {
        icon: <ArrowPathIcon className="h-3 w-3 animate-spin text-blue-500" />,
        message: `Queued: ${feed.initialScrapeMessage || "Waiting..."}`,
        actionsDisabled: true,
        showProgress: true,
      };
    case "FETCHING_LISTINGS":
    case "PROCESSING_LISTINGS":
    case "SAVING_LISTINGS":
      return {
        icon: <ArrowPathIcon className="h-3 w-3 animate-spin text-blue-500" />,
        message: `${feed.initialScrapeMessage || "Processing..."} (${
          progress || 0
        }%)`,
        actionsDisabled: true,
        showProgress: true,
      };
    case "FAILED":
      return {
        icon: <ExclamationTriangleIcon className="h-3 w-3 text-red-500" />,
        message: `Failed: ${feed.initialScrapeMessage || "Error occurred"}`,
        actionsDisabled: true,
        showProgress: false,
      };
    case "COMPLETED":
      return {
        message: "",
        actionsDisabled: false,
        showProgress: false,
      };
    case "NONE":
    default:
      return { message: "", actionsDisabled: false, showProgress: false };
  }
};

interface FeedListProps {
  feeds: Feed[];
  onEdit: (feed: Feed) => void;
  onDelete: (feedId: string) => void;
  isLoading: boolean; // isLoading prop is still useful for general mutation states if needed by parent
}

export function FeedList({
  feeds,
  onEdit,
  onDelete,
  isLoading, // Keep isLoading prop, FeedsPage will manage its meaning
}: FeedListProps) {
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return "N/A";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Invalid Date";
    }
  };

  // The main loading spinner for empty initial state is now handled by FeedsPage.
  // This component now only shows the list or "No locations added yet" if not loading and list is empty.
  if (feeds.length === 0 && !isLoading) {
    return (
      <div className="px-6 py-10 text-center">
        <RssIcon className="h-12 w-12 mx-auto text-gray-300 mb-4" />
        <p className="text-gray-500 font-medium text-lg">
          No locations added yet.
        </p>
        <p className="text-gray-400 text-sm">
          We currently only support one location. Please delete your existing
          location to start a new search.
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="border border-gray-200 bg-white rounded-lg overflow-hidden">
        {feeds.length > 0 ? (
          <div className="divide-y divide-gray-200">
            {feeds.map((feed) => {
              const {
                icon: statusIcon,
                message: statusMessage,
                actionsDisabled,
                showProgress,
              } = getInitialScrapeDisplayInfo(feed);
              const isProcessing =
                feed.initialScrapeStatus &&
                !["COMPLETED", "FAILED", "NONE"].includes(
                  feed.initialScrapeStatus
                );

              return (
                <div
                  key={feed.id}
                  className={`px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between hover:bg-gray-50/70 ${
                    isProcessing || feed.initialScrapeStatus === "FAILED"
                      ? "opacity-75"
                      : ""
                  }`}
                >
                  <div
                    className={`flex-grow mb-3 sm:mb-0 ${
                      actionsDisabled ? "cursor-not-allowed" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-0.5">
                      {statusIcon && (
                        <span className="flex-shrink-0">{statusIcon}</span>
                      )}
                      <h3
                        className={`font-medium text-lg ${
                          isProcessing || feed.initialScrapeStatus === "FAILED"
                            ? "text-gray-600"
                            : "text-primary"
                        }`}
                      >
                        {feed.name}
                      </h3>
                    </div>
                    {statusMessage &&
                      feed.initialScrapeStatus !== "COMPLETED" &&
                      feed.initialScrapeStatus !== "NONE" && (
                        <p
                          className={`text-xs mb-1 ${
                            feed.initialScrapeStatus === "FAILED"
                              ? "text-red-600"
                              : "text-gray-500"
                          }`}
                        >
                          Status: {statusMessage}
                        </p>
                      )}
                    {showProgress &&
                      feed.initialScrapeProgress !== null &&
                      feed.initialScrapeProgress !== undefined && (
                        <Progress
                          value={feed.initialScrapeProgress}
                          className="h-1 w-1/2 my-1"
                        />
                      )}

                    <div className="space-y-1">
                      <p className="text-sm text-gray-600 break-all">
                        {/* Feed link:{" "} */}
                        <a
                          href={feed.craigslistUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`hover:underline ${
                            isProcessing ||
                            feed.initialScrapeStatus === "FAILED"
                              ? "text-gray-500 pointer-events-none"
                              : "text-orange-600"
                          }`}
                          onClick={(e) =>
                            (isProcessing ||
                              feed.initialScrapeStatus === "FAILED") &&
                            e.preventDefault()
                          }
                        >
                          {feed.craigslistUrl}
                        </a>
                      </p>
                      <p className="text-xs text-gray-500">
                        Last Updated: {formatDate(feed.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            disabled={actionsDisabled}
                          >
                            <Link
                              href={`/explore?feedId=${feed.id}`}
                              onClick={(e) =>
                                actionsDisabled && e.preventDefault()
                              }
                            >
                              View Listings
                            </Link>
                          </Button>
                        </div>
                      </TooltipTrigger>
                      {actionsDisabled && (
                        <TooltipContent>
                          <p>Location is currently processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onEdit(feed)}
                            disabled={actionsDisabled}
                          >
                            Edit
                          </Button>
                        </div>
                      </TooltipTrigger>
                      {actionsDisabled && (
                        <TooltipContent>
                          <p>Location is currently processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onDelete(feed.id)}
                            disabled={actionsDisabled}
                          >
                            Delete
                          </Button>
                        </div>
                      </TooltipTrigger>
                      {actionsDisabled && (
                        <TooltipContent>
                          <p>Location is currently processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
