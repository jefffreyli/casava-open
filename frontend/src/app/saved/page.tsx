"use client";

import { useEffect, useState, useCallback } from "react";
import { Listing } from "@/types";
import { SavedListingsGrid } from "@/components/saved/savedListingsGrid";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BookmarkSimple } from "@phosphor-icons/react/dist/ssr";
import { useSavedListings } from "@/hooks/useSavedListings";

export default function SavedListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session, status } = useSession();
  const router = useRouter();
  const { getSavedListings, checkSavedStatus } = useSavedListings();

  const fetchListings = useCallback(async () => {
    if (session) {
      setIsLoading(true);
      const data = await getSavedListings();
      setListings(data);
      setIsLoading(false);
    }
  }, [session, getSavedListings]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
    } else if (status === "authenticated") {
      fetchListings();
    }
  }, [status, router, fetchListings]);

  // Filter the list on every render based on the global state from the hook.
  // When a listing is unsaved, the hook broadcasts an update, this component re-renders,
  // and the unsaved item is filtered out.
  const visibleListings = listings.filter((listing) =>
    checkSavedStatus(listing.id)
  );

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6 flex justify-between items-center">
            <Link
              href="/explore"
              className="inline-flex items-center text-gray-600 hover:text-orange-600 transition-colors"
              aria-label="Back to Explore"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Explore
            </Link>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200 mb-6">
            <div className="flex items-center">
              <div className="bg-primary p-3 rounded-lg mr-4">
                <BookmarkSimple className="h-6 w-6 text-white" weight="fill" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  Saved Listings
                </h1>
                <p className="text-sm text-gray-500">
                  View and manage your saved housing listings
                </p>
              </div>
            </div>
            {status === "unauthenticated" && !isLoading && (
              <div className="text-center py-6 bg-yellow-50 border border-yellow-200 rounded-md mt-4">
                <p className="text-yellow-700">
                  Please{" "}
                  <Link
                    href="/signin?callbackUrl=/saved"
                    className="font-bold underline hover:text-yellow-800"
                  >
                    sign in
                  </Link>{" "}
                  to view your saved listings.
                </p>
              </div>
            )}
          </div>

          <SavedListingsGrid
            listings={visibleListings}
            isLoading={isLoading}
            onRefresh={fetchListings}
          />
        </div>
      </main>
    </div>
  );
}
