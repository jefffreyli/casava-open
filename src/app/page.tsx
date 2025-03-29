"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Filters } from "@/components/filters/Filters";
import { ListingsGrid } from "@/components/listings/ListingGrid";
import { Footer } from "@/components/layout/Footer";
import { FilterValues, Listing } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

// Mock data - in a real application, this would come from an API
const MOCK_LISTINGS: Listing[] = [
  {
    id: "1",
    price: 1470,
    property_type: "Apartment",
    bedrooms: 2,
    bathrooms: 1,
    location: "Northgate, Seattle, WA",
    available_from: "2025-06-16",
    available_until: "2025-08-31",
    utilities_included: true,
    gender_preference: "Any",
    post_time: "2025-03-26",
    post_url: "https://example.com/listing/1",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
  },
  {
    id: "2",
    price: 1049,
    price_negotiable: true,
    property_type: "Private Room",
    bedrooms: 4,
    bathrooms: 2,
    location: "University District, Seattle, WA",
    available_from: "2025-05-01",
    available_until: "2025-07-31",
    utilities_included: true,
    parking: true,
    gender_preference: "Female",
    post_time: "2025-03-20",
    post_url: "https://example.com/listing/2",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
    description: "Furnished room with gym access and laundry on-site",
  },
  {
    id: "3",
    price: "Price Negotiable",
    property_type: "Studio",
    location: "Capitol Hill, Seattle, WA",
    available_from: "2025-04-15",
    available_until: "2025-09-01",
    utilities_included: false,
    parking: "Monthly Fee",
    gender_preference: "Any",
    post_time: "2025-03-28",
    post_url: "https://example.com/listing/3",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
  },
  {
    id: "4",
    price: 1800,
    property_type: "Apartment",
    bedrooms: 1,
    bathrooms: 1,
    location: "Belltown, Seattle, WA",
    available_from: "2025-04-01",
    available_until: "2025-10-01",
    utilities_included: true,
    parking: true,
    gender_preference: "Any",
    post_time: "2025-03-25",
    post_url: "https://example.com/listing/4",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
  },
  {
    id: "5",
    price: 2200,
    property_type: "Apartment",
    bedrooms: 2,
    bathrooms: 2,
    location: "South Lake Union, Seattle, WA",
    available_from: "2025-05-15",
    available_until: "2025-08-15",
    utilities_included: false,
    parking: true,
    gender_preference: "Any",
    post_time: "2025-03-22",
    post_url: "https://example.com/listing/5",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
    description: "Modern apartment with balcony, washer/dryer in unit",
  },
  {
    id: "6",
    price: 950,
    property_type: "Private Room",
    bedrooms: 3,
    bathrooms: 1.5,
    location: "Fremont, Seattle, WA",
    available_from: "2025-04-10",
    available_until: "2025-09-30",
    utilities_included: true,
    parking: false,
    gender_preference: "Male",
    post_time: "2025-03-27",
    post_url: "https://example.com/listing/6",
    image_url:
      "https://kgip.com/wp-content/uploads/2025/02/Seattle-Sublease-Photo.jpg.webp",
  },
];

export default function Home() {
  const [filteredListings, setFilteredListings] =
    useState<Listing[]>(MOCK_LISTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");

  useEffect(() => {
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
    setIsLoading(true);
    const filterPromise = new Promise<void>((resolve) => {
      // Simulate API request delay
      setTimeout(() => {
        // Filter implementation - in a real app, this would likely be a server-side operation
        const filtered = MOCK_LISTINGS.filter((listing) => {
          // Filter by city
          if (filters.city && !listing.location.includes(filters.city)) {
            return false;
          }

          // Filter by price
          if (typeof listing.price === "number") {
            if (
              listing.price < filters.priceMin ||
              listing.price > filters.priceMax
            ) {
              return false;
            }
          }

          // Filter by dates - simplified
          if (filters.startDate && filters.endDate) {
            // Would implement real date filtering logic here
          }

          // Filter by bedrooms
          if (filters.bedrooms && listing.bedrooms) {
            if (filters.bedrooms === "4+") {
              if (listing.bedrooms < 4) return false;
            } else if (listing.bedrooms.toString() !== filters.bedrooms) {
              return false;
            }
          }

          // Filter by bathrooms
          if (filters.bathrooms && listing.bathrooms) {
            if (filters.bathrooms === "2+") {
              if (listing.bathrooms < 2) return false;
            } else if (listing.bathrooms.toString() !== filters.bathrooms) {
              return false;
            }
          }

          // Filter by keywords
          if (filters.keywords && listing.description) {
            const keywords = filters.keywords.toLowerCase().split(/\s+/);
            const matches = keywords.some((keyword) =>
              listing.description?.toLowerCase().includes(keyword)
            );
            if (!matches) return false;
          }

          // Filter by search term
          if (searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const inLocation = listing.location
              .toLowerCase()
              .includes(searchLower);
            const inDescription =
              listing.description?.toLowerCase().includes(searchLower) || false;
            const inPropertyType = listing.property_type
              .toLowerCase()
              .includes(searchLower);

            if (!inLocation && !inDescription && !inPropertyType) {
              return false;
            }
          }

          return true;
        });

        setFilteredListings(filtered);
        setIsLoading(false);
      }, 500);
    });

    filterPromise.catch((error: any) => {
      console.error("Error filtering listings:", error);
      setIsLoading(false);
      // Optionally show an error state to the user
    });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    handleFilterChange({
      city: "Seattle",
      priceMin: 500,
      priceMax: 3000,
      startDate: "",
      endDate: "",
      bedrooms: "",
      bathrooms: "",
      keywords: "",
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow bg-gray-50">
        {/* Search Bar - Now outside the container for full width */}
        <div className="w-full bg-white border-b py-4 mb-6">
          <div className="max-w-7xl px-4 mx-auto">
            <form onSubmit={handleSearch} className="flex gap-2 max-w-2xl">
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
              <ListingsGrid listings={filteredListings} isLoading={isLoading} />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
