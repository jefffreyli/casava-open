"use client";

import React, { useState, useEffect } from 'react';
import { MapPinIcon, PlusIcon } from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "next-auth/react";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import useFeeds from "@/hooks/useFeeds";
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

export default function LocationSettings() {
  const router = useRouter();
  const { status } = useSession();
  const { feeds, deleteFeed } = useFeeds();
  const [userCities, setUserCities] = useState<City[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [newCity, setNewCity] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    const fetchUserCities = async () => {
      try {
        if (status === "loading") return;
        
        if (status === "unauthenticated") {
          setIsLoading(false);
          return;
        }

        const cities = await CitiesAPI.getUserCities();
        setUserCities(cities);

        // Update localStorage with the first city if it exists
        if (cities.length > 0) {
          const storedPreferences = localStorage.getItem("assistantPreferences");
          const preferences = storedPreferences ? JSON.parse(storedPreferences) : {
            budget: { min: 0, max: 3000 },
            bedrooms: 1,
            bathrooms: 1,
            moveInDate: new Date().toISOString().split('T')[0],
            duration: 'flexible',
            lifestyle: [],
            priorities: []
          };
          
          preferences.city = cities[0].displayName;
          localStorage.setItem("assistantPreferences", JSON.stringify(preferences));
        }
      } catch (error) {
        console.error("Error loading cities:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserCities();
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
        moveInDate: new Date().toISOString().split('T')[0],
        duration: 'flexible'
      };

      // Save to localStorage
      localStorage.setItem("assistantPreferences", JSON.stringify(updatedPreferences));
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
      // Delete all feeds
      await Promise.all(feeds.map(feed => deleteFeed(feed.id)));
      
      // Clear localStorage
      localStorage.removeItem("assistantPreferences");
      
      // Redirect to onboarding
      router.push("/assistant/preferences");
    } catch (error) {
      console.error("Error resetting location:", error);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <div className="bg-blue-500 p-2 rounded-lg">
            <MapPinIcon className="h-5 w-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900">Your Location</h2>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
        </div>
      ) : userCities.length > 0 && !isEditing ? (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg text-gray-700">{userCities[0].displayName}</span>
          </div>
          <Button
            variant="ghost"
            onClick={handleReset}
            disabled={isResetting}
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            {isResetting ? "Resetting..." : "Reset"}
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
            onClick={() => router.push("/assistant/preferences")}
            className="bg-blue-500 hover:bg-blue-600 text-white"
          >
            <PlusIcon className="h-5 w-5 mr-2" />
            Add Your Location
          </Button>
        </div>
      )}
    </div>
  );
} 