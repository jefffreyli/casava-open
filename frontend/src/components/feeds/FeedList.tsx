// frontend/src/components/feeds/FeedList.tsx
"use client";

import Link from "next/link";
import {
  Rss,
  Edit3,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { Feed, InitialScrapeStatusType } from "@/types/feed"; // Import InitialScrapeStatusType
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress"; // Import Progress
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"; // Assuming you have Tooltip

// Helper to get display info for initial scrape status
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
        icon: <Loader2 className="h-3 w-3 animate-spin text-blue-500" />,
        message: `Queued: ${feed.initialScrapeMessage || "Waiting..."}`,
        actionsDisabled: true,
        showProgress: true,
      };
    case "FETCHING_LISTINGS":
    case "PROCESSING_LISTINGS":
    case "SAVING_LISTINGS":
      return {
        icon: <Loader2 className="h-3 w-3 animate-spin text-blue-500" />,
        message: `${feed.initialScrapeMessage || "Processing..."} (${
          progress || 0
        }%)`,
        actionsDisabled: true,
        showProgress: true,
      };
    case "FAILED":
      return {
        icon: <AlertCircle className="h-3 w-3 text-red-500" />,
        message: `Failed: ${feed.initialScrapeMessage || "Error occurred"}`,
        actionsDisabled: true,
        showProgress: false,
      };
    case "COMPLETED":
      return {
        icon: <></>,
        message: "Initial listings ready",
        actionsDisabled: false,
        showProgress: false,
      };
    case "NONE": // For feeds created before this system or if status is not set
    default:
      return { message: "", actionsDisabled: false, showProgress: false };
  }
};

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

  if (isLoading && feeds.length === 0) {
    // Show loading only if feeds are empty and loading
    return <div className="text-center py-10">Loading your feeds...</div>;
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
                      ? "opacity-75 cursor-not-allowed"
                      : ""
                  }`}
                >
                  <div className="flex-grow mb-3 sm:mb-0">
                    <div className="flex items-center gap-2 mb-0.5">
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

                    <p className="text-sm text-gray-600 break-all">
                      URL:{" "}
                      <a
                        href={feed.craigslistUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`hover:underline ${
                          isProcessing || feed.initialScrapeStatus === "FAILED"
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
                      Source: {feed.source} | Last Updated:{" "}
                      {formatDate(feed.updatedAt)}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          {" "}
                          {/* Wrap button for disabled tooltip to work */}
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
                          <p>Feed is currently processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => !actionsDisabled && onEdit(feed)}
                            aria-label={`Edit ${feed.name}`}
                            disabled={actionsDisabled}
                            className={
                              actionsDisabled ? "cursor-not-allowed" : ""
                            }
                          >
                            <Edit3
                              className={`h-4 w-4 ${
                                actionsDisabled
                                  ? "text-gray-400"
                                  : "text-gray-500 hover:text-orange-600"
                              }`}
                            />
                          </Button>
                        </div>
                      </TooltipTrigger>
                      {actionsDisabled && (
                        <TooltipContent>
                          <p>Cannot edit while processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              !actionsDisabled && onDelete(feed.id)
                            }
                            aria-label={`Delete ${feed.name}`}
                            disabled={actionsDisabled}
                            className={
                              actionsDisabled ? "cursor-not-allowed" : ""
                            }
                          >
                            <Trash2
                              className={`h-4 w-4 ${
                                actionsDisabled
                                  ? "text-gray-400"
                                  : "text-gray-500 hover:text-red-600"
                              }`}
                            />
                          </Button>
                        </div>
                      </TooltipTrigger>
                      {actionsDisabled && (
                        <TooltipContent>
                          <p>Cannot delete while processing.</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          !isLoading && ( // Only show "No feeds" if not loading and feeds array is empty
            <div className="px-6 py-10 text-center">
              <Rss className="h-12 w-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 font-medium text-lg">
                No feeds created yet.
              </p>
              <p className="text-gray-400 text-sm">
                Click &ldquo;Create New Feed&rdquo; to start monitoring
                Craigslist searches.
              </p>
            </div>
          )
        )}
      </div>
    </TooltipProvider>
  );
}
