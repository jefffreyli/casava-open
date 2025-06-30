"use client";

import { useState, useEffect } from "react";
import { BellIcon, ClockIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type NotificationTiming = "1h" | "6h" | "12h" | "24h" | "48h" | "off";

const API_BASE_URL = "http://localhost:3001/api"; // Hardcoded for now

export default function NotificationSettings() {
  const [emailTiming, setEmailTiming] = useState<NotificationTiming>("24h");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const timingOptions = [
    { value: "1h", label: "1h", description: "Hourly" },
    { value: "6h", label: "6h", description: "4x daily" },
    { value: "12h", label: "12h", description: "2x daily" },
    { value: "24h", label: "24h", description: "Daily" },
    { value: "48h", label: "48h", description: "Every 2 days" },
    { value: "off", label: "Off", description: "Disabled" },
  ] as const;

  // Load preferences on component mount
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/user/notification-preferences`,
          {
            method: "GET",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          setEmailTiming(data.emailNotificationFrequency || "24h");
        } else {
          console.warn(
            "Failed to load notification preferences, using default"
          );
        }
      } catch (error) {
        console.error("Error loading notification preferences:", error);
        toast.error("Failed to load notification settings");
      } finally {
        setLoading(false);
      }
    };

    loadPreferences();
  }, []);

  const handleTimingChange = async (value: NotificationTiming) => {
    if (saving) return; // Prevent multiple simultaneous requests

    const previousValue = emailTiming;
    setEmailTiming(value); // Optimistic update
    setSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/user/notification-preferences`,
        {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            emailNotificationFrequency: value,
          }),
        }
      );

      if (response.ok) {
        const selectedOption = timingOptions.find((opt) => opt.value === value);
        if (value === "off") {
          toast.success("Email notifications disabled");
        } else {
          toast.success(
            `Email notifications set to every ${selectedOption?.description.toLowerCase()}`
          );
        }
      } else {
        // Revert on error
        setEmailTiming(previousValue);
        const errorData = await response.json().catch(() => ({}));
        toast.error(
          errorData.error || "Failed to update notification settings"
        );
      }
    } catch (error) {
      // Revert on error
      setEmailTiming(previousValue);
      console.error("Error updating notification preferences:", error);
      toast.error("Failed to update notification settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <div className="flex items-center mb-6">
          <BellIcon className="h-5 w-5 text-gray-500 mr-2" />
          <h2 className="text-xl font-semibold">Manage Notifications</h2>
        </div>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
      <div className="flex items-center mb-6">
        <BellIcon className="h-5 w-5 text-gray-500 mr-2" />
        <h2 className="text-xl font-semibold">Manage Notifications</h2>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex items-center mb-3">
            <ClockIcon className="h-4 w-4 text-gray-500 mr-2" />
            <label className="text-sm font-medium text-gray-700">
              Email Notification Frequency
            </label>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Choose how often you&apos;d like to receive email summaries of new
              listings.
            </p>

            <div className="flex gap-1 ml-4">
              {timingOptions.map((option) => (
                <Button
                  key={option.value}
                  size="sm"
                  variant={
                    emailTiming === option.value
                      ? option.value === "off"
                        ? "destructive"
                        : "default"
                      : "outline"
                  }
                  onClick={() => handleTimingChange(option.value)}
                  disabled={saving}
                  className="h-7 px-2 min-w-[42px] text-xs disabled:opacity-50"
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
