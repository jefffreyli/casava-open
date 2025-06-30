"use client";

import { TermsHeader } from "@/components/terms/TermsHeader";
import { TermsContent } from "@/components/terms/TermsContent";

export default function TermsPage() {
  const lastUpdated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-lg shadow-sm p-8 md:p-12">
          <TermsHeader lastUpdated={lastUpdated} />
          <TermsContent />
        </div>
      </div>
    </div>
  );
}
