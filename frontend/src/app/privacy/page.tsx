"use client";

import { PrivacyHeader } from "@/components/privacy/PrivacyHeader";
import { PrivacyContent } from "@/components/privacy/PrivacyContent";

export default function PrivacyPage() {
  const lastUpdated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-lg shadow-sm p-8 md:p-12">
          <PrivacyHeader lastUpdated={lastUpdated} />
          <PrivacyContent />
        </div>
      </div>
    </div>
  );
}
