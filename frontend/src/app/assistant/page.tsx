"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AssistantPage() {
  const router = useRouter();

  useEffect(() => {
    // Check if user has existing preferences/response
    const storedPreferences = localStorage.getItem("assistantPreferences");
    
    if (storedPreferences) {
      // User has preferences, redirect to results
      router.push("/assistant/results");
    } else {
      // No preferences, redirect to preferences page
      router.push("/assistant/preferences");
    }
  }, [router]);

  // Show loading while redirecting
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading...</p>
      </div>
    </div>
  );
}