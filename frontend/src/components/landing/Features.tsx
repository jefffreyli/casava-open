import React from "react";
import LeftFeature from "./LeftFeature";
import RightFeature from "./RightFeature";
import { Sparkle } from "@phosphor-icons/react/dist/ssr";

const Features = () => {
  return (
    <div className="py-16">
      <div className="flex justify-center">
        <button
          className="flex items-center gap-2 px-3 py-1 mb-4 rounded-full bg-white border border-gray-200 text-xs font-medium shadow-sm hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-300"
          aria-label="How it works"
        >
          <Sparkle />
          Features
        </button>
      </div>

      <div>
        <LeftFeature
          sectionLabel="Rankings"
          sectionIcon={
            <span
              className="w-6 h-6 bg-orange-400 rounded-full"
              aria-label="ranking icon"
            />
          }
          title="Deal Rankings"
          description="Quickly see which listings offer the best value with our automatic deal ranking system. Instantly identify top deals and make smarter decisions."
          image={
            <span
              className="w-full h-full bg-gray-300 rounded-xl"
              aria-label="deal rankings image"
            />
          }
          imageAlt="Deal rankings feature image"
        />

        <RightFeature
          sectionLabel="Notifications"
          sectionIcon={
            <span
              className="w-6 h-6 bg-blue-400 rounded-full"
              aria-label="notification icon"
            />
          }
          title="Instant Notification Alerts"
          description="Get notified the moment new listings are posted. Stay ahead of the competition and never miss out on a great opportunity again."
          image={
            <span
              className="w-full h-full bg-gray-300 rounded-xl"
              aria-label="notification alerts image"
            />
          }
          imageAlt="Notification alerts feature image"
        />

        <LeftFeature
          sectionLabel="Saved Listings"
          sectionIcon={
            <span
              className="w-6 h-6 bg-green-400 rounded-full"
              aria-label="saved icon"
            />
          }
          title="Save Your Saved Listings"
          description="Easily save and organize listings you're interested in. Access your saved items anytime and keep track of potential deals."
          image={
            <span
              className="w-full h-full bg-gray-300 rounded-xl"
              aria-label="saved listings image"
            />
          }
          imageAlt="Saved listings feature image"
        />
      </div>
    </div>
  );
};

export default Features;
