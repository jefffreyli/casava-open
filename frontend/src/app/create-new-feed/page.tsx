"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FeedForm } from "@/components/feeds/FeedForm";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useRouter } from "next/navigation";
import useFeeds, { FeedCreateData } from "@/hooks/useFeeds";
import { useSession } from "next-auth/react";
import { AuthDebugger } from "@/components/AuthDebugger";

export default function CreateNewFeedPage() {
  const router = useRouter();
  const { createFeed, isMutating, error: hookError, clearError } = useFeeds();
  const [operationError, setOperationError] = useState<string | null>(null);
  // session is used indirectly via sessionStatus
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: session, status: sessionStatus } = useSession();

  const handleCreateFeed = async (feedData: Omit<FeedCreateData, "userId">) => {
    if (sessionStatus !== "authenticated") {
      alert("Please sign in to create a feed.");
      router.push("/signin");
      return;
    }
    setOperationError(null);
    clearError();

    const result = await createFeed(feedData); // userId is handled within the hook

    if (result) {
      router.push("/feeds");
    } else {
      // Error is set by the hook, or set a specific operation error
      setOperationError(
        hookError || "Failed to create feed. Please try again."
      );
    }
  };

  const handleCancel = () => {
    router.push("/feeds");
  };

  const displayError = hookError || operationError;

  if (sessionStatus === "loading") {
    return (
      <div className="flex flex-col min-h-screen bg-gray-50 items-center justify-center">
        <p>Loading session...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="mb-6">
            <Link
              href="/feeds"
              className="inline-flex items-center text-gray-600 hover:text-orange-600 transition-colors"
              aria-label="Back to Feeds"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to My Feeds
            </Link>
          </div>
          <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
            <h1 className="text-2xl font-bold text-gray-800 mb-1">
              Create New Monitored Feed
            </h1>
            <p className="text-sm text-gray-500 mb-6">
              Enter a name and the Craigslist search URL you want to monitor.
            </p>
            {displayError && (
              <div
                className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4"
                role="alert"
              >
                <strong className="font-bold">Error: </strong>
                <span className="block sm:inline">{displayError}</span>
                <button
                  onClick={() => {
                    setOperationError(null);
                    clearError();
                  }}
                  className="absolute top-0 bottom-0 right-0 px-4 py-3"
                >
                  <span className="text-2xl">×</span>
                </button>
              </div>
            )}
            {sessionStatus === "unauthenticated" ? (
              <div className="text-center py-6 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-yellow-700">
                  Please{" "}
                  <Link
                    href="/signin"
                    className="font-bold underline hover:text-yellow-800"
                  >
                    sign in
                  </Link>{" "}
                  to create a new feed.
                </p>
              </div>
            ) : (
              <>
                <FeedForm
                  onSubmit={handleCreateFeed}
                  onCancel={handleCancel}
                  isLoading={isMutating}
                />
                <AuthDebugger />
              </>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
