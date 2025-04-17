import React from "react";
import { motion } from "framer-motion";
import { CheckCircle, XCircle } from "@phosphor-icons/react/dist/ssr";

interface Feature {
  name: string;
  description: string;
}

interface Platform {
  name: string;
  features: Record<string, boolean>;
}

const features: Feature[] = [
  {
    name: "Real-time listing verification",
    description: "Ensures all listings are active and legitimate",
  },
  {
    name: "Unified search experience",
    description: "Search across multiple sources in one place",
  },
  {
    name: "Scam protection",
    description: "Advanced verification to prevent fraudulent listings",
  },
  {
    name: "Standardized format",
    description: "Consistent listing format for easy comparison",
  },
  {
    name: "Direct messaging",
    description: "Communicate with hosts directly in the platform",
  },
  {
    name: "Price transparency",
    description: "Clear pricing with no hidden fees",
  },
];

const platforms: Platform[] = [
  {
    name: "Facebook Marketplace",
    features: {
      "Real-time listing verification": false,
      "Unified search experience": false,
      "Scam protection": false,
      "Standardized format": false,
      "Direct messaging": true,
      "Price transparency": false,
    },
  },
  {
    name: "Craigslist",
    features: {
      "Real-time listing verification": false,
      "Unified search experience": false,
      "Scam protection": false,
      "Standardized format": false,
      "Direct messaging": true,
      "Price transparency": true,
    },
  },
  {
    name: "Airbnb",
    features: {
      "Real-time listing verification": true,
      "Unified search experience": false,
      "Scam protection": true,
      "Standardized format": true,
      "Direct messaging": true,
      "Price transparency": false,
    },
  },
  {
    name: "Casava",
    features: {
      "Real-time listing verification": true,
      "Unified search experience": true,
      "Scam protection": true,
      "Standardized format": true,
      "Direct messaging": true,
      "Price transparency": true,
    },
  },
];

const Comparison = () => {
  return (
    <div className="w-full">
      <div className="max-w-7xl mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="overflow-x-auto"
        >
          <div className="min-w-full inline-block align-middle">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-lg">
              {/* Table Header */}
              <div className="grid grid-cols-[1.5fr_repeat(4,1fr)] border-b border-gray-200 bg-gray-50">
                <div className="p-6">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Features
                  </h3>
                </div>
                {platforms.map((platform) => (
                  <div
                    key={platform.name}
                    className={`p-6 ${
                      platform.name === "Casava" ? "bg-primary/5" : ""
                    }`}
                  >
                    <h3 className="text-lg font-semibold text-gray-900">
                      {platform.name}
                    </h3>
                  </div>
                ))}
              </div>

              {/* Table Body */}
              <div className="divide-y divide-gray-200">
                {features.map((feature) => (
                  <div
                    key={feature.name}
                    className="grid grid-cols-[1.5fr_repeat(4,1fr)] hover:bg-gray-50"
                  >
                    <div className="p-6">
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-900">
                          {feature.name}
                        </span>
                        <span className="mt-1 text-sm text-gray-500">
                          {feature.description}
                        </span>
                      </div>
                    </div>
                    {platforms.map((platform) => (
                      <div
                        key={`${platform.name}-${feature.name}`}
                        className={`p-6 flex items-center justify-center ${
                          platform.name === "Casava" ? "bg-primary/5" : ""
                        }`}
                      >
                        {platform.features[feature.name] ? (
                          <CheckCircle
                            className="text-primary w-6 h-6"
                            weight="fill"
                          />
                        ) : (
                          <XCircle
                            className="text-gray-300 w-6 h-6"
                            weight="fill"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Comparison;
