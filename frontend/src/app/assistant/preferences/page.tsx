"use client";

import React, { useState, useEffect } from "react";
import {
  SparklesIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  MinusIcon,
  PlusIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { AssistantAPI } from "@/lib/assistant-api-client";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

type FormData = {
  budget: string;
  bedrooms: number | "studio";
  bathrooms: number;
  lifestyle: string;
  priorities: string[];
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

export default function AssistantPreferences() {
  const router = useRouter();
  const { data: session, status } = useSession();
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
    // Don't fetch cities until session is loaded
    if (status === "loading") {
      console.log("Session still loading, waiting...");
      return;
    }

    const fetchUserCities = async () => {
      try {
        console.log("Fetching user cities...");
        console.log("Session status:", status);
        console.log("Session data:", session);
        console.log(
          "API URL being used:",
          IS_DEV ? "/api/backend" : PROD_API_URL
        );
        console.log("Environment:", process.env.NODE_ENV);

        if (status === "unauthenticated") {
          console.warn("⚠️ User is not authenticated, redirecting to login");
          router.push("/signin");
          return;
        }

        const cities = await CitiesAPI.getUserCities();
        console.log("✅ User cities loaded successfully:", cities);
        setUserCities(cities);

        if (cities.length === 0) {
          console.warn(
            "⚠️ No cities found for user - user may not be authenticated or have no cities configured"
          );
        }
      } catch (error) {
        console.error("❌ Failed to fetch user cities:", error);
        console.error("Error details:", {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });

        // Try to get more details about the error
        if (error instanceof Error && error.message.includes("HTTP")) {
          console.error(
            "This looks like an HTTP error - check Network tab for the actual response"
          );
        }
      } finally {
        setIsLoadingCities(false);
      }
    };

    fetchUserCities();
  }, [status, router, session]); // Added missing dependencies

  const handleStepperChange = (
    field: "bedrooms" | "bathrooms",
    increment: boolean
  ) => {
    setFormData((prev) => {
      if (field === "bedrooms") {
        const currentValue = prev.bedrooms;
        if (increment) {
          // If currently "studio", set to 1, otherwise increment
          const newValue =
            currentValue === "studio" ? 1 : (currentValue as number) + 1;
          const clampedValue = Math.min(10, newValue);

          if (!validateRoomCount(clampedValue, "bedrooms")) {
            return prev;
          }

          return {
            ...prev,
            bedrooms: clampedValue,
          };
        } else {
          // If decrementing
          const currentNumericValue =
            currentValue === "studio" ? 0 : (currentValue as number);
          const newValue =
            currentNumericValue <= 1 ? "studio" : currentNumericValue - 1;

          if (!validateRoomCount(newValue, "bedrooms")) {
            return prev;
          }

          return {
            ...prev,
            bedrooms: newValue,
          };
        }
      } else {
        // Handle bathrooms normally
        const currentValue = prev[field];
        const newValue = increment ? currentValue + 1 : currentValue - 1;
        const clampedValue = Math.max(1, Math.min(10, newValue));

        if (!validateRoomCount(clampedValue, field)) {
          return prev;
        }

        return {
          ...prev,
          [field]: clampedValue,
        };
      }
    });
  };

  const handlePriorityMove = (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= formData.priorities.length) return;

    const newPriorities = [...formData.priorities];
    [newPriorities[index], newPriorities[newIndex]] = [
      newPriorities[newIndex],
      newPriorities[index],
    ];

    setFormData((prev) => ({
      ...prev,
      priorities: newPriorities,
    }));
  };

  const handleBudgetChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Only allow positive numbers
    if (value === "" || (parseFloat(value) >= 0 && !isNaN(parseFloat(value)))) {
      setFormData((prev) => ({
        ...prev,
        budget: value,
      }));
    }
  };

  const handleSubmit = async () => {
    // Validate all fields before submitting
    if (!validateBudget(formData.budget)) {
      return;
    }

    if (
      !validateRoomCount(formData.bedrooms, "bedrooms") ||
      !validateRoomCount(formData.bathrooms, "bathrooms")
    ) {
      return;
    }

    if (formData.lifestyle.trim().length < 10) {
      return;
    }

    setIsLoading(true);

    try {
      // Prepare preferences object
      const preferences = {
        budget: {
          min: 0,
          max: Math.min(parseFloat(formData.budget), 50000),
        },
        bedrooms: formData.bedrooms === "studio" ? 0 : formData.bedrooms,
        bathrooms: formData.bathrooms,
        lifestyle: formData.lifestyle
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        priorities: formData.priorities,
        moveInDate: new Date().toISOString().split("T")[0],
        duration: "flexible",
        city:
          userCities.length > 0
            ? userCities[0].displayName
            : "Seattle, WA, USA",
      };

      console.log('[handleSubmit] Prepared preferences:', preferences);

      // Save preferences to database if user is logged in
      if (session?.user) {
        try {
          console.log('[handleSubmit] Saving preferences to database...');
          const result = await AssistantAPI.saveUserPreferences(preferences);
          console.log('[handleSubmit] Database save result:', result);
        } catch (error) {
          console.error("Failed to save preferences to database:", error);
          // Continue with local storage as fallback
        }
      }

      // Store in localStorage as backup
      localStorage.setItem("assistantPreferences", JSON.stringify(preferences));
      console.log('[handleSubmit] Saved to localStorage');

      // If user is logged in, fetch personalized results and auto-pin top 3
      if (session?.user) {
        try {
          const results = await AssistantAPI.getPersonalizedResults(preferences);

          if (results.topListings && results.topListings.length > 0) {
            // Extract the top 3 listing IDs
            const top3Ids = results.topListings
              .slice(0, 3)
              .map((listing) => listing.id);

            // Auto-pin the top 3 listings
            await replaceAllPinnedListings(top3Ids);
          }
        } catch (error) {
          console.error("Failed to auto-pin top 3 listings:", error);
          // Don't block navigation if pinning fails
        }
      }

      console.log('[handleSubmit] Navigating to results...');
      // Navigate to results page
      router.push("/assistant/results");
    } catch (error) {
      console.error("Error in handleSubmit:", error);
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
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 text-center">
            <h1 className="text-4xl text-gray-800 mb-4">Set Your Preferences</h1>
            <p className="text-lg text-gray-600">
              Tell us what you&apos;re looking for so we can find your perfect match.
            </p>
          </div>

          {/* City Display for when cities are configured */}
          {isLoadingCities ? (
            <div className="bg-white rounded-xl p-4 border border-blue-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-gray-200 rounded-full animate-pulse" />
                <div className="flex-1 min-w-0">
                  <div className="h-4 bg-gray-200 rounded animate-pulse w-32 mb-2" />
                  <div className="h-3 bg-gray-100 rounded animate-pulse w-48" />
                </div>
                <div className="flex-shrink-0 w-20 h-7 bg-gray-200 rounded-lg animate-pulse" />
              </div>
            </div>
          ) : userCities.length > 0 ? (
            <div className="bg-white rounded-xl p-4 border border-blue-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="flex-shrink-0 w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-sm">📍</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-primary-dark">
                    {userCities.length === 1
                      ? `Searching in ${userCities[0].displayName}`
                      : `Searching in ${userCities.length} Cities`}
                  </h3>
                  <p className="text-xs text-primary mt-0.5">
                    {userCities.length === 1
                      ? `Your search is focused on ${userCities[0].displayName} area listings`
                      : `Cities: ${userCities
                          .map((city) => city.displayName.split(",")[0])
                          .join(", ")}`}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Main Form Sections in a Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column - Basic Details */}
            <div className="space-y-6">
              <div className="bg-white rounded-xl p-6 border border-blue-100">
                <h2 className="text-lg text-blue-900 mb-4">Basic Details</h2>

                <div className="space-y-4">
                  {/* Budget */}
                  <div>
                    <label className="text-blue-800 text-sm mb-1 block">
                      Maximum Monthly Rent
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                        $
                      </span>
                      <Input
                        type="number"
                        placeholder="2500"
                        value={formData.budget}
                        onChange={handleBudgetChange}
                        min="0"
                        max="50000"
                        className="pl-8 border-blue-200 focus:ring-blue-500 rounded-lg"
                      />
                    </div>
                    {formData.budget && !validateBudget(formData.budget) && (
                      <p className="text-xs text-red-600 mt-1">
                        Please enter a valid budget between $1 and $50,000
                      </p>
                    )}
                  </div>

                  {/* Bedrooms & Bathrooms */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-blue-800 text-sm mb-1 block">
                        Bedrooms
                      </label>
                      <div className="flex items-center space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleStepperChange("bedrooms", false)}
                          className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                          disabled={formData.bedrooms === "studio"}
                        >
                          <MinusIcon className="h-4 w-4" />
                        </Button>
                        <span className="text-sm w-10 text-center">
                          {formData.bedrooms === "studio"
                            ? "Studio"
                            : formData.bedrooms}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleStepperChange("bedrooms", true)}
                          className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                          disabled={
                            typeof formData.bedrooms === "number" &&
                            formData.bedrooms >= 10
                          }
                        >
                          <PlusIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-blue-800 text-sm mb-1 block">
                        Bathrooms
                      </label>
                      <div className="flex items-center space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleStepperChange("bathrooms", false)}
                          className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                          disabled={formData.bathrooms <= 1}
                        >
                          <MinusIcon className="h-4 w-4" />
                        </Button>
                        <span className="text-sm w-10 text-center">
                          {formData.bathrooms}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleStepperChange("bathrooms", true)}
                          className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                          disabled={formData.bathrooms >= 10}
                        >
                          <PlusIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lifestyle Section */}
              <div className="bg-white rounded-xl p-6 border border-blue-100">
                <h2 className="text-lg text-blue-900 mb-4">Lifestyle Preferences</h2>
                <div>
                  <label className="text-blue-800 text-sm mb-2 block">
                    Describe your ideal living situation
                  </label>
                  <textarea
                    value={formData.lifestyle}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        lifestyle: e.target.value,
                      }))
                    }
                    placeholder="I'm a nurse working night shifts, so I need a quiet building. A short, safe walk to a grocery store is important. I love cooking, so a modern kitchen would be great..."
                    className="w-full h-24 p-3 border border-blue-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    maxLength={500}
                  />
                  <div className="flex justify-between mt-1">
                    <p className="text-xs text-gray-500">
                      Tell us about your work, lifestyle, and what matters to you
                      (minimum 10 characters)
                    </p>
                    <p className="text-xs text-gray-500">
                      {formData.lifestyle.length}/500
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              {/* No Cities Notice */}
              {!isLoadingCities && userCities.length === 0 && (
                <div className="bg-white rounded-xl p-4 border border-blue-100">
                  <div className="flex items-center gap-4">
                    <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center">
                      <MapPinIcon className="w-5 h-5 text-blue-500 transform rotate-45" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-semibold text-gray-900">
                        Choose Your Location
                      </h3>
                      <p className="text-xs text-gray-600 mt-0.5">
                        Set your location to get personalized recommendations.
                      </p>
                    </div>
                    <Button
                      onClick={() => router.push('/explore')}
                      className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200"
                    >
                      Set Location
                    </Button>
                  </div>
                </div>
              )}

              {/* Priorities Section */}
              <div className="bg-white rounded-xl p-6 border border-blue-100">
                <h2 className="text-lg text-blue-900 mb-4">Priorities</h2>

                <div>
                  <label className="text-blue-800 text-sm mb-2 block">
                    What matters most? (Drag to reorder)
                  </label>
                  <div className="space-y-2">
                    {formData.priorities.map((priorityId, index) => {
                      const card = PRIORITY_CARDS.find((c) => c.id === priorityId);
                      if (!card) return null;

                      return (
                        <div
                          key={card.id}
                          className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg border border-blue-200"
                        >
                          <div className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs">
                            {index + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm text-gray-900">{card.label}</h4>
                            <p className="text-xs text-gray-600">
                              {card.description}
                            </p>
                          </div>
                          <div className="flex flex-col space-y-1">
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => handlePriorityMove(index, "up")}
                              disabled={index === 0}
                              className="h-5 w-5 p-0 hover:bg-blue-100"
                            >
                              <ChevronUpIcon className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => handlePriorityMove(index, "down")}
                              disabled={index === formData.priorities.length - 1}
                              className="h-5 w-5 p-0 hover:bg-blue-100"
                            >
                              <ChevronDownIcon className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="mt-6 w-full flex justify-center">
            <Button
              onClick={handleSubmit}
              disabled={
                !validateBudget(formData.budget) ||
                formData.lifestyle.trim().length < 10 ||
                isLoading
              }
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-3 px-8 text-lg transition-all duration-200 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 max-w-4xl mx-auto"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                  Analyzing Listings...
                </>
              ) : (
                <>
                  <SparklesIcon className="mr-2 h-4 w-4" />
                  Find My Matches
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
