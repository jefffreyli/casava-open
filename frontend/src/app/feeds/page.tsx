"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FeedList } from "@/components/feeds/FeedList";
import { Feed } from "@/types/feed";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
// Mock data for existing feeds
const mockFeeds: Feed[] = [
  { id: 1, name: "Tech News", source: "Facebook", updatedAt: "2 hours ago" },
  {
    id: 2,
    name: "Apartments SF",
    source: "Craigslist",
    updatedAt: "1 day ago",
  },
  {
    id: 3,
    name: "Job Listings",
    source: "Craigslist",
    updatedAt: "3 days ago",
  },
];

export default function Feeds() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <Link
              href="/"
              className="inline-flex items-center text-gray-600 hover:text-orange-600"
              aria-label="Back to Home"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Home
            </Link>
          </div>

          <FeedList feeds={mockFeeds} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
