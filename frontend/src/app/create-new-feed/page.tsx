"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import { FeedOptions } from "../../components/create-new-feed/FeedOptions";
import { GenerateFeed } from "../../components/create-new-feed/GenerateFeed";
import { FeedSource } from "@/types/feed";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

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
      <Footer />
    </div>
  );
}
