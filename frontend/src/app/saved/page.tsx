"use client";

import { useEffect, useState } from "react";
import { Listing } from "@/types";
import { SavedListingsGrid } from "@/components/saved/SavedListingsGrid";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Bookmark } from "lucide-react";

export default function SavedListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
      return;
    }

    const fetchSavedListings = async () => {
      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/saved`,
          {
            credentials: "include",
          }
        );
        if (!response.ok) throw new Error("Failed to fetch saved listings");
        const data = await response.json();
        setListings(data);
      } catch (error) {
        console.error("Error fetching saved listings:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (status === "authenticated") {
      fetchSavedListings();
    }
  }, [status, router]);

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`http://localhost:3001/api/listings/saved`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch saved listings");
      const data = await response.json();
      setListings(data);
    } catch (error) {
      console.error("Error refreshing saved listings:", error);
    } finally {
      setIsLoading(false);
    }
  };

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
              <div className="bg-orange-500 p-2 rounded-lg mr-3">
                <Bookmark className="h-8 w-8 text-white" />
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
            listings={listings}
            isLoading={isLoading}
            onRefresh={handleRefresh}
          />
        </div>
      </main>
    </div>
  );
}
