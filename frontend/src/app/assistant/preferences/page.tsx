"use client";

import React, { useState, useEffect } from "react";
import {
  SparklesIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  MinusIcon,
  PlusIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  AdjustmentsHorizontalIcon,
  BuildingOfficeIcon,
  CurrencyDollarIcon,
  HomeIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { AssistantAPI } from "@/lib/assistant-api-client";
import { ListingCard } from "@/components/explore/listings/ListingCard";
import { Listing, ListingIntent, ListingSource, ContactMethod } from "@/types";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

type FormData = {
  budget: string;
  bedrooms: number | "studio";
  bathrooms: number;
  lifestyle: string;
  priorities: string[];
  city?: string;
};

const validateBudget = (value: string): boolean => {
  const num = parseFloat(value);
  return !isNaN(num) && num > 0 && num <= 50000;
};

const validateRoomCount = (
  value: number | "studio",
  field: "bedrooms" | "bathrooms"
): boolean => {
  if (field === "bedrooms" && value === "studio") return true;
  if (typeof value !== "number") return false;
  return (
    Number.isInteger(value) &&
    value >= (field === "bedrooms" ? 0 : 1) &&
    value <= 10
  );
};

const PRIORITY_CARDS = [
  { id: "price", label: "Price", description: "Best value for money" },
  { id: "location", label: "Location", description: "Prime neighborhood" },
  { id: "amenities", label: "Amenities", description: "Features & facilities" },
  { id: "vibe", label: "Vibe", description: "Atmosphere & community" },
];

// Static preview listings
const PREVIEW_LISTINGS: Listing[] = [
  {
    id: "preview-1",
    feedId: "preview",
    title: "Modern Studio in Capitol Hill",
    description: "Bright and airy studio with updated appliances",
    price: "$1,500/month",
    images: ["https://picsum.photos/seed/1/400/300"],
    address: {
      street: "123 Broadway E",
      city: "Seattle",
      state: "WA",
      postalCode: 98102,
      country: "USA"
    },
    rooms: 0,
    bathrooms: 1,
    availableFrom: new Date().toISOString(),
    availableTo: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    postTime: new Date().toISOString(),
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    amenities: ["Dishwasher", "In-unit Laundry", "Hardwood Floors"],
    contactMethod: ContactMethod.EMAIL,
    postUrl: "https://example.com/listing/1",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "preview-2",
    feedId: "preview",
    title: "Spacious 2BR in Ballard",
    description: "Pet-friendly apartment with private balcony",
    price: "$2,400/month",
    images: ["https://picsum.photos/seed/2/400/300"],
    address: {
      street: "456 NW Market St",
      city: "Seattle",
      state: "WA",
      postalCode: 98107,
      country: "USA"
    },
    rooms: 2,
    bathrooms: 1,
    availableFrom: new Date().toISOString(),
    availableTo: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    postTime: new Date().toISOString(),
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    amenities: ["Parking", "Dishwasher", "Pet Friendly"],
    contactMethod: ContactMethod.EMAIL,
    postUrl: "https://example.com/listing/2",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "preview-3",
    feedId: "preview",
    title: "Cozy 1BR in Queen Anne",
    description: "Recently renovated with city views",
    price: "$1,800/month",
    images: ["https://picsum.photos/seed/3/400/300"],
    address: {
      street: "789 Queen Anne Ave N",
      city: "Seattle",
      state: "WA",
      postalCode: 98109,
      country: "USA"
    },
    rooms: 1,
    bathrooms: 1,
    availableFrom: new Date().toISOString(),
    availableTo: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    postTime: new Date().toISOString(),
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    amenities: ["Dishwasher", "Central AC", "City Views"],
    contactMethod: ContactMethod.EMAIL,
    postUrl: "https://example.com/listing/3",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "preview-4",
    feedId: "preview",
    title: "Modern 2BR in South Lake Union",
    description: "Luxury apartment with rooftop access",
    price: "$2,800/month",
    images: ["https://picsum.photos/seed/4/400/300"],
    address: {
      street: "101 Dexter Ave N",
      city: "Seattle",
      state: "WA",
      postalCode: 98109,
      country: "USA"
    },
    rooms: 2,
    bathrooms: 2,
    availableFrom: new Date().toISOString(),
    availableTo: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    postTime: new Date().toISOString(),
    intent: ListingIntent.OFFERING,
    source: ListingSource.FACEBOOK,
    amenities: ["Gym", "Rooftop", "In-unit Laundry"],
    contactMethod: ContactMethod.EMAIL,
    postUrl: "https://example.com/listing/4",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
];

export default function AssistantPreferences() {
  const router = useRouter();
  const { user, status } = useAuth();
  const { replaceAllPinnedListings } = usePinnedListings();
  const [isLoading, setIsLoading] = useState(false);
  const [userCities, setUserCities] = useState<City[]>([]);
  const [isLoadingCities, setIsLoadingCities] = useState(true);
  const [formData, setFormData] = useState<FormData>({
    budget: "",
    bedrooms: 1,
    bathrooms: 1,
    lifestyle: "",
    priorities: [...PRIORITY_CARDS.map((card) => card.id)],
  });

  // Fetch user cities on component mount
  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated" || !user) {
      router.push("/signin");
      return;
    }

    const fetchUserCities = async () => {
      try {
        const cities = await CitiesAPI.getUserCities();
        setUserCities(cities);
      } catch (error) {
        console.error("Failed to fetch user cities:", error);
      } finally {
        setIsLoadingCities(false);
      }
    };

    fetchUserCities();
  }, [status, router, user]);

  const handleSubmit = async () => {
    try {
      setIsLoading(true);
      
      const preferences = {
        budget: {
          min: 0,
          max: Math.min(parseFloat(formData.budget) || 0, 50000),
        },
        bedrooms: formData.bedrooms === "studio" ? 0 : formData.bedrooms,
        bathrooms: formData.bathrooms,
        lifestyle: formData.lifestyle.split(",").map(s => s.trim()).filter(Boolean),
        priorities: formData.priorities,
        city: userCities[0]?.displayName || "Seattle, WA, USA",
        moveInDate: new Date().toISOString().split("T")[0],
        duration: "flexible",
      };

      localStorage.setItem("assistantPreferences", JSON.stringify(preferences));

      if (user) {
        try {
          const results = await AssistantAPI.getPersonalizedResults(preferences);
          if (results.topListings && results.topListings.length > 0) {
            const top3Ids = results.topListings.slice(0, 3).map((listing) => listing.id);
            await replaceAllPinnedListings(top3Ids);
          }
        } catch (error) {
          console.error("Failed to auto-pin top 3 listings:", error);
        }
      }

      router.push("/assistant/results");
    } catch (error) {
      console.error("Error in handleSubmit:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <h2 className="text-xl text-gray-900">Analyzing Listings...</h2>
          <LoadingTips />
          <p className="text-gray-600">
            Comparing thousands of listings to your unique preferences...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div>
        {/* Search-like Header */}
        <div className="bg-white border-b">
          <div className="px-4 py-6">
            <div className="flex flex-col items-center text-center mb-8">
              <h1 className="text-3xl font-semibold text-gray-900 mb-2">
                Search and decide with intelligence
              </h1>
              <p className="text-gray-600 max-w-2xl">
                Tell us what you're looking for and our AI will find the best matches for you
              </p>
            </div>

            <div className="flex gap-4 max-w-4xl mx-auto">
              {/* Location Display */}
              {userCities.length > 0 ? (
                <div className="flex-1 flex items-center gap-2 bg-gray-50 px-4 py-2 rounded-lg border border-gray-200">
                  <MapPinIcon className="h-5 w-5 text-gray-500" />
                  <span className="text-gray-700">
                    {userCities.length === 1
                      ? userCities[0].displayName
                      : `${userCities.length} Cities Selected`}
                  </span>
                </div>
              ) : (
                <Button
                  onClick={() => router.push('/explore')}
                  variant="outline"
                  className="flex-1 flex items-center gap-2"
                >
                  <MapPinIcon className="h-5 w-5" />
                  Set Location
                </Button>
              )}

              {/* Budget Input */}
              <div className="flex-1">
                <Input
                  type="number"
                  placeholder="Monthly Budget"
                  value={formData.budget}
                  onChange={(e) => setFormData(prev => ({ ...prev, budget: e.target.value }))}
                  className="w-full"
                />
              </div>

              {/* Room Configuration */}
              <div className="flex-1 flex items-center gap-4">
                {/* Bedrooms */}
                <div className="flex-1 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      bedrooms: prev.bedrooms === "studio" ? 0 : Math.max(0, (prev.bedrooms as number) - 1)
                    }))}
                  >
                    <MinusIcon className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[60px] text-center text-gray-700">
                    {formData.bedrooms === "studio" ? "Studio" : `${formData.bedrooms} bed`}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      bedrooms: prev.bedrooms === "studio" ? 1 : Math.min(10, (prev.bedrooms as number) + 1)
                    }))}
                  >
                    <PlusIcon className="h-4 w-4" />
                  </Button>
                </div>

                {/* Bathrooms */}
                <div className="flex-1 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      bathrooms: Math.max(1, prev.bathrooms - 1)
                    }))}
                  >
                    <MinusIcon className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[60px] text-center text-gray-700">
                    {formData.bathrooms} bath
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setFormData(prev => ({
                      ...prev,
                      bathrooms: Math.min(10, prev.bathrooms + 1)
                    }))}
                  >
                    <PlusIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Search Button */}
              <Button
                onClick={handleSubmit}
                className="flex items-center gap-2 px-6"
                disabled={isLoading || userCities.length === 0}
              >
                <SparklesIcon className="h-5 w-5" />
                Find Matches
              </Button>
            </div>

            {/* NLP Input */}
            <div className="mt-6 max-w-4xl mx-auto">
              <textarea
                value={formData.lifestyle}
                onChange={(e) => setFormData(prev => ({ ...prev, lifestyle: e.target.value }))}
                placeholder="Tell us about your ideal living situation (e.g., I'm a nurse working night shifts, so I need a quiet building...)"
                className="w-full h-24 p-3 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                maxLength={500}
              />
              <div className="flex justify-between mt-1">
                <p className="text-[11px] text-gray-500">
                  Tell us about your work, lifestyle, and what matters to you
                </p>
                <p className="text-[11px] text-gray-500">
                  {formData.lifestyle.length}/500
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Listings */}
        <div className="mt-8 max-w-7xl mx-auto px-4 pb-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">
              Preview Matches
            </h2>
            <Button variant="ghost" onClick={() => router.push('/assistant/results')} className="text-primary">
              View All
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PREVIEW_LISTINGS.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                mode="pin"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
