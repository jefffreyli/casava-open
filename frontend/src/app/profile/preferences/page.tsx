"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { AssistantAPI } from "@/lib/assistant-api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AdjustmentsHorizontalIcon,
  CheckCircleIcon,
  PencilIcon,
} from "@heroicons/react/24/outline";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { RefinePreferencesModal } from "@/components/assistant/RefinePreferencesModal";
import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { toast } from "sonner";

export default function ProfilePreferencesPage() {
  const router = useRouter();
  const { status } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (status === "loading") return;

    if (status === "unauthenticated") {
      router.push("/signin");
      return;
    }

    loadPreferences();
  }, [status, router]);

  const loadPreferences = async () => {
    try {
      const dbPreferences = await AssistantAPI.getUserPreferences();
      if (dbPreferences) {
        // Convert database format to the expected format
        const formattedPreferences: UserPreferences = {
          budget: {
            min: dbPreferences.budgetMin || 0,
            max: dbPreferences.budgetMax || 5000,
          },
          bedrooms: dbPreferences.bedrooms || 1,
          bathrooms: dbPreferences.bathrooms || 1,
          lifestyle: dbPreferences.lifestyle || [],
          priorities: dbPreferences.priorities || [
            "price",
            "location",
            "amenities",
            "vibe",
          ],
          moveInDate:
            dbPreferences.moveInDate || new Date().toISOString().split("T")[0],
          duration: dbPreferences.duration || "flexible",
          city: dbPreferences.city || "Seattle, WA, USA",
        };
        setPreferences(formattedPreferences);
      }
    } catch (error) {
      console.error("Failed to load preferences:", error);
      toast.error("Failed to load preferences");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePreferences = async (newPreferences: UserPreferences) => {
    try {
      await AssistantAPI.saveUserPreferences(newPreferences);
      setPreferences(newPreferences);
      setIsModalOpen(false);
      toast.success("Preferences updated successfully!");
    } catch (error) {
      console.error("Failed to update preferences:", error);
      toast.error("Failed to update preferences");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingTips />
      </div>
    );
  }

  if (!preferences) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            No preferences found
          </h2>
          <Button onClick={() => router.push("/assistant/preferences")}>
            Set Your Preferences
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Your Assistant Preferences
            </h1>
            <p className="text-gray-600">
              Review and update your preferences for personalized
              recommendations
            </p>
          </div>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-5 w-5 text-green-600" />
                <span className="text-sm text-gray-600">Preferences saved</span>
              </div>
              <Button
                onClick={() => setIsModalOpen(true)}
                variant="outline"
                className="flex items-center gap-2"
              >
                <PencilIcon className="h-4 w-4" />
                Edit Preferences
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Budget Range
                </h3>
                <p className="text-lg text-gray-900">
                  ${preferences.budget.min} - ${preferences.budget.max}/month
                </p>
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Location
                </h3>
                <p className="text-lg text-gray-900">{preferences.city}</p>
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Bedrooms
                </h3>
                <p className="text-lg text-gray-900">
                  {preferences.bedrooms === 0 ? "Studio" : preferences.bedrooms}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Bathrooms
                </h3>
                <p className="text-lg text-gray-900">{preferences.bathrooms}</p>
              </div>

              <div className="md:col-span-2">
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Lifestyle
                </h3>
                {(() => {
                  const lifestyle = Array.isArray(preferences.lifestyle)
                    ? preferences.lifestyle
                    : [];
                  return (
                    <p className="text-lg text-gray-900">
                      {lifestyle.length > 0
                        ? lifestyle.join(", ")
                        : "Not specified"}
                    </p>
                  );
                })()}
              </div>

              <div className="md:col-span-2">
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Priorities (in order)
                </h3>
                <div className="flex flex-wrap gap-2 mt-2">
                  {(() => {
                    const priorities = Array.isArray(preferences.priorities)
                      ? preferences.priorities
                      : [];
                    return priorities.map((priority, index) => (
                      <span
                        key={priority}
                        className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                      >
                        {index + 1}. {priority}
                      </span>
                    ));
                  })()}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-200">
              <Button
                onClick={() => router.push("/assistant")}
                className="w-full"
              >
                <AdjustmentsHorizontalIcon className="h-4 w-4 mr-2" />
                View Personalized Results
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {isModalOpen && (
        <RefinePreferencesModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          currentPreferences={preferences}
          onUpdate={handleUpdatePreferences}
        />
      )}
    </div>
  );
}
