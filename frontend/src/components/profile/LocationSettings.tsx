"use client";

import React, { useState, useEffect } from "react";
import { LoaderCircle, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/NeonAuthContext";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import { useRouter } from "next/navigation";

interface UserPreferences {
  budget: { min: number; max: number };
  bedrooms: number;
  bathrooms: number;
  city: string;
  lifestyle?: string[];
  priorities?: string[];
  moveInDate?: string;
  duration?: string;
  additionalRequirements?: string;
}

const API_BASE_URL =
  process.env.NODE_ENV === "development"
    ? "/api/backend"
    : process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

export default function LocationSettings() {
  const router = useRouter();
  const { status } = useAuth();
  const { feeds, deleteFeed } = useFeeds();
  const [userCities, setUserCities] = useState<City[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [newCity, setNewCity] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    const fetchCities = async () => {
      if (status === "authenticated") {
        try {
          const cities = await CitiesAPI.getUserCities();
          setUserCities(cities);
        } catch (error) {
          console.error("Failed to fetch user cities:", error);
        } finally {
          setIsLoading(false);
        }
      }
    };

    fetchCities();
  }, [status]);

  const handleSaveCity = () => {
    if (!newCity.trim()) return;

    try {
      const updatedPreferences: UserPreferences = {
        budget: { min: 0, max: 3000 },
        bedrooms: 1,
        bathrooms: 1,
        city: newCity.trim(),
        lifestyle: [],
        priorities: [],
        moveInDate: new Date().toISOString().split("T")[0],
        duration: "flexible",
      };

      // Save to localStorage
      localStorage.setItem(
        "assistantPreferences",
        JSON.stringify(updatedPreferences)
      );
      setIsEditing(false);
      setNewCity("");

      // Refresh the page to trigger a re-fetch of cities
      window.location.reload();
    } catch (error) {
      console.error("Error saving city:", error);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      // Make API call to reset user's location
      const response = await fetch(`${API_BASE_URL}/cities/reset`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to reset location");
      }

      // Clear assistant preferences from localStorage
      localStorage.removeItem("assistantPreferences");

      // Redirect to explore page
      router.push("/explore");
    } catch (error) {
      console.error("Failed to reset location:", error);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <div className="bg-blue-500 p-2 rounded-lg">
            <Pin className="h-5 w-5 text-white rotate-45" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900">Your Location</h2>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-4">
          <LoaderCircle className="h-6 w-6 text-blue-500 animate-spin" />
        </div>
      ) : userCities.length > 0 && !isEditing ? (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg text-gray-700">
              {userCities[0].displayName}
            </span>
          </div>
          <Button
            variant="destructive"
            onClick={handleReset}
            disabled={isResetting}
            className="flex items-center gap-2"
          >
            {isResetting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Resetting...
              </>
            ) : (
              "Reset"
            )}
          </Button>
        </div>
      ) : isEditing ? (
        <div className="space-y-4">
          <Input
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            placeholder="Enter your city (e.g., New York, NY, USA)"
            className="w-full"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setNewCity("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCity}
              className="bg-blue-500 hover:bg-blue-600 text-white"
            >
              Save Location
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Button
            onClick={() => router.push("/explore")}
            className="bg-blue-500 hover:bg-blue-600 text-white"
          >
            <Pin className="h-5 w-5 mr-2 rotate-45" />
            Add Your Location
          </Button>
        </div>
      )}
    </div>
  );
}
