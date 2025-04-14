"use client";
import React, { useState, useEffect } from "react";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Filters } from "@/components/filters/Filters";
import { ListingTabView } from "@/components/listings/ListingTabView";
import { Footer } from "@/components/layout/Footer";
import { ListingComparison } from "@/components/ListingComparison";
import { ComparisonBar } from "@/components/ComparisonBar";
import { FilterValues, Listing } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, BarChart2 } from "lucide-react";
import useListings from "@/hooks/useListings";
import useComparisonStore from "@/hooks/useComparisonStore";

export default function Home() {
  const {
    filteredListings,
    isLoading,
    error,
    filterListings,
    fetchListings,
  }: {
    filteredListings: Listing[];
    isLoading: boolean;
    error: string | null;
    filterListings: (filters: FilterValues, searchTerm?: string) => void;
    fetchListings: (forceRefresh?: boolean) => Promise<Listing[]>;
  } = useListings();

  // Get the comparison count - just to re-render when it changes
  const { count } = useComparisonStore();

  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [showComparison, setShowComparison] = useState<boolean>(false);

  useEffect(() => {
    // redirect("/"); // TODO: Uncomment during development
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => {
      window.removeEventListener("resize", checkMobile);
    };
  }, []);

  const handleFilterChange = (filters: FilterValues) => {
    filterListings(filters, searchTerm);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();

    // Apply the current search term with default filters
    filterListings(
      {
        city: "Seattle",
        priceMin: 500,
        priceMax: 3000,
        startDate: "",
        endDate: "",
        bedrooms: "",
        bathrooms: "",
        keywords: "",
      },
      searchTerm
    );
  };

  const handleRefresh = () => {
    fetchListings(true); // Force refresh when clicking refresh button
  };

  // Show comparison view if toggled
  if (showComparison) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow bg-gray-50">
          <ListingComparison onClose={() => setShowComparison(false)} />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow bg-gray-50">
        <div className="w-full bg-white border-b py-4 mb-6">
          <div className="max-w-7xl px-4 mx-auto">
            <div className="flex justify-between items-center">
              <form
                onSubmit={handleSearch}
                className="flex gap-2 w-full max-w-[500px]"
              >
                <Input
                  placeholder="Search by location, description, or property type..."
                  className="flex-grow"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Button type="submit" className="bg-primary">
                  <Search className="h-4 w-4 mr-1" /> Search
                </Button>
              </form>

              <Button
                onClick={() => setShowComparison(true)}
                variant="outline"
                className="ml-4 flex items-center gap-1 border-primary text-primary"
                disabled={count < 2}
              >
                <BarChart2 className="h-4 w-4" />
                Compare ({count})
              </Button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4">
          <div className="flex gap-6">
            {/* Fixed filter section on the left - wider now */}
            <aside className="w-72 flex-shrink-0 self-start sticky top-20 -ml-2">
              <Filters
                onFilterChange={handleFilterChange}
                isMobile={isMobile}
              />
            </aside>

            {/* Listings grid */}
            <div className="flex-grow min-w-0">
              {error ? (
                <div className="bg-white p-4 rounded-lg border border-red-300 text-red-600">
                  <p>{error}</p>
                  <Button
                    onClick={handleRefresh}
                    className="mt-2"
                    variant="outline"
                    size="sm"
                  >
                    Try Again
                  </Button>
                </div>
              ) : (
                <ListingTabView
                  listings={filteredListings}
                  isLoading={isLoading}
                  onRefresh={handleRefresh}
                />
              )}
            </div>
          </div>
        </div>

        {/* Comparison bar - only shows when items are selected */}
        <ComparisonBar onCompare={() => setShowComparison(true)} />
      </main>

      <Footer />
    </div>
  );
}
