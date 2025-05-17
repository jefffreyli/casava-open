"use client";
import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ListingComparison } from "@/components/ListingComparison";
import { Button } from "@/components/ui/button";
import { Listing } from "@/types";
import { ArrowLeft } from "lucide-react";
import useListings from "@/hooks/useListings";

export default function ComparisonPage() {
  const searchParams = useSearchParams();
  const [comparisonListings, setComparisonListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { listings, mutate } = useListings();

  useEffect(() => {
    const loadListings = async () => {
      setIsLoading(true);

      const listingIdsParam = searchParams.get("listings");
      if (!listingIdsParam) {
        setIsLoading(false);
        return;
      }

      const listingIds = listingIdsParam.split(",");
      let allListings = listings;
      if (listings.length === 0) {
        const result = await mutate();
        allListings = result || [];
      }

      const filtered = allListings.filter((listing) =>
        listingIds.includes(listing.id)
      );
      setComparisonListings(filtered);
      setIsLoading(false);
    };

    loadListings();
  }, [searchParams, listings, mutate]);

  const goBack = () => {
    window.close();
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <Button
            onClick={goBack}
            variant="outline"
            className="mb-4 flex items-center"
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to listings
          </Button>

          {isLoading ? (
            <div className="w-full flex flex-col items-center justify-center py-12 px-4">
              <div className="h-10 w-10 rounded-full border-2 border-t-primary border-r-primary border-b-primary-light border-l-primary-light animate-spin mb-4"></div>
              <p className="text-lg font-medium text-primary">
                Loading comparison...
              </p>
            </div>
          ) : comparisonListings.length < 2 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-xl font-bold text-primary mb-4">
                Not enough listings to compare
              </h2>
              <p className="text-gray-600 mb-4">
                You need at least 2 listings to make a comparison. Please go
                back and select more listings.
              </p>
              <Button onClick={goBack}>Return to listings</Button>
            </div>
          ) : (
            <ListingComparison
              selectedListings={comparisonListings}
              standalonePage={true}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
