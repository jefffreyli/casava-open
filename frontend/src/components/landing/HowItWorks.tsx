import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline";
import React from "react";

const features = [
  {
    id: "knowledgeable-team",
    icon: <WrenchScrewdriverIcon className="w-6 h-6" />,
    title: "Built by the most knowledgeable team in mid-term rentals",
    description:
      "We know rentals inside and out so you don't have to. From corporate housing to student internships, we've seen it all.",
  },
  {
    id: "powerful-features",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M13 10V3L4 14h7v7l9-11h-7z"
        />
      </svg>
    ),
    title: "More powerful, and feature rich than anything else",
    description:
      "From AI-powered matching to advanced filtering, Casava has everything you need to find your perfect rental.",
  },
  {
    id: "reliable-works",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
    title: "It actually works. Like, really works.",
    description: (
      <>
        <span>99.9% uptime.</span> No clunky workarounds. No crashing
        dashboards. Just reliable, seamless rental search.
      </>
    ),
  },
  {
    id: "white-glove-support",
    icon: (
      <svg
        className="w-6 h-6"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
        />
      </svg>
    ),
    title: "White-glove onboarding & support",
    description:
      "We don't just onboard you, we guide your entire rental journey, optimize your search, and make sure you get the best results possible.",
  },
];

const HowItWorks = () => {
  return (
    <div className="w-full py-20">
      <div className="max-w-[68rem] mx-auto px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl md:text-5xl text-gray-900">Why Casava?</h1>
          <button className="hidden md:inline-flex items-center justify-center rounded-xl bg-orange-600 px-6 py-3 text-base font-medium text-white transition-colors hover:bg-[#EB3F00]">
            <span>Get Started</span>
            <span className="ml-2">→</span>
          </button>
        </div>

        <p className="text-base text-gray-700 mb-8 max-w-2xl">
          We built the rental platform we wish existed. Then we made it smarter.
        </p>

        {/* Features Grid */}
        <div className="grid grid-cols-4 gap-6">
          {features.map((feature) => (
            <div
              key={feature.id}
              className="bg-white rounded-md border border-gray-200 p-6"
            >
              <div className="w-10 h-10 rounded-md bg-orange-600/10 flex items-center justify-center text-orange-600 mb-4">
                {feature.icon}
              </div>
              <h3 className="text-lg text-gray-900 mb-4">{feature.title}</h3>
              <p className="text-gray-600 leading-relaxed text-sm">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HowItWorks;
