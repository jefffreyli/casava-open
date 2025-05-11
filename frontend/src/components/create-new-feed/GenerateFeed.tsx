"use client";

import { Globe } from "lucide-react";
import { useState } from "react";

interface GenerateFeedProps {
  onGenerate: (url: string) => void;
}

export function GenerateFeed({ onGenerate }: GenerateFeedProps) {
  const [url, setUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      onGenerate(url.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex mb-8">
      <div className="flex-1 relative">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Enter URL, Topic or Keyword"
          className="w-full pl-4 pr-16 py-3 border border-gray-200 rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Feed URL or keyword"
        />
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center">
          <Globe className="h-5 w-5 text-gray-400 mr-1" />
          <span className="text-sm text-gray-500">US</span>
        </div>
      </div>
      <button
        type="submit"
        className="bg-orange-500 hover:bg-orange-600 text-white font-medium py-3 px-6 rounded-r-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={!url.trim()}
        aria-label="Generate Feed"
      >
        Generate
      </button>
    </form>
  );
}
