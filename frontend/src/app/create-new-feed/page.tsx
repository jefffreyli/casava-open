"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import { FeedOptions } from "./FeedOptions";
import { GenerateFeed } from "./GenerateFeed";
import { FeedSource } from "@/types/feed";
import { Header } from "@/components/layout/Header";

export default function CreateNewFeed() {
  const handleGenerate = (url: string) => {
    // TODO: Implement feed generation logic
    console.log("Generating feed for URL:", url);
  };

  const handleSelectSource = (source: FeedSource) => {
    // TODO: Implement source selection logic
    console.log("Selected source:", source);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-6 mt-4">
        <div className="max-w-5xl mx-auto">
          <GenerateFeed onGenerate={handleGenerate} />
          <FeedOptions onSelectSource={handleSelectSource} />
        </div>
      </main>

      <footer className="mt-auto border-t border-gray-200 py-6">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-center">
              <div className="flex space-x-6 mb-4 md:mb-0">
                <Link
                  href="/about"
                  className="text-orange-600 hover:text-orange-800"
                >
                  About
                </Link>
                <Link
                  href="/terms"
                  className="text-orange-600 hover:text-orange-800"
                >
                  Terms
                </Link>
                <Link
                  href="/privacy"
                  className="text-orange-600 hover:text-orange-800"
                >
                  Privacy
                </Link>
                <Link
                  href="/contact"
                  className="text-orange-600 hover:text-orange-800"
                >
                  Contact
                </Link>
              </div>
              <div className="text-gray-500 text-sm">
                © {new Date().getFullYear()} Casava. All rights reserved.
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
