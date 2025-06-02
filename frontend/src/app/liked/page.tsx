"use client";

import { useEffect, useState } from "react";
import { Listing } from "@/types";
import { LikedListingsGrid } from "@/components/liked/LikedListingsGrid";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LikedListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
      return;
    }

    const fetchLikedListings = async () => {
      try {
        const response = await fetch(
          `http://localhost:3001/api/listings/liked`,
          {
            credentials: "include",
          }
        );
        if (!response.ok) throw new Error("Failed to fetch liked listings");
        const data = await response.json();
        setListings(data);
      } catch (error) {
        console.error("Error fetching liked listings:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (status === "authenticated") {
      fetchLikedListings();
    }
  }, [status, router]);

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`http://localhost:3001/api/listings/liked`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch liked listings");
      const data = await response.json();
      setListings(data);
    } catch (error) {
      console.error("Error refreshing liked listings:", error);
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
    <main className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Liked Listings</h1>
        <p className="mt-2 text-gray-600">
          View and manage your saved housing listings
        </p>
      </div>
      <LikedListingsGrid
        listings={listings}
        isLoading={isLoading}
        onRefresh={handleRefresh}
      />
    </main>
  );
}
