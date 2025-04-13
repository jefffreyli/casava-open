"use client";

import { HeroSection } from "@/components/landing/sections/HeroSection";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-light/10 via-white to-primary-light/5">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-7xl mx-auto">
          <HeroSection />
        </div>
      </div>
    </div>
  );
}
