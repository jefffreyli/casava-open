import React from "react";
import Image from "next/image";

const features = [
  {
    id: 1,
    image: "https://placehold.co/48x48/FFF5F5/F97316?text=S",
    title: "Smart Search",
    description:
      "Our AI-powered search understands your preferences and finds the perfect matches.",
  },
  {
    id: 2,
    image: "https://placehold.co/48x48/FFF5F5/F97316?text=R",
    title: "Real-time Updates",
    description:
      "Get instant notifications when new listings match your criteria.",
  },
  {
    id: 3,
    image: "https://placehold.co/48x48/FFF5F5/F97316?text=A",
    title: "AI Assistant",
    description:
      "Get personalized recommendations and insights from our AI assistant.",
  },
  {
    id: 4,
    image: "https://placehold.co/48x48/FFF5F5/F97316?text=V",
    title: "Verified Listings",
    description:
      "Every listing is verified to ensure you're getting accurate information.",
  },
];

const HowItWorks = () => {
  return (
    <div className="w-full">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-24">
          <p className="text-orange-600 text-sm uppercase tracking-wide mb-4 font-medium">
            THE FUTURE OF RENTAL SEARCH
          </p>
          <h2 className="text-4xl md:text-6xl font-semibold text-gray-900 mb-6">
            Intelligence at Every Step
          </h2>
          <p className="text-xl text-gray-600">
            Casava transforms your rental search with AI-powered insights and
            real-time updates.
          </p>
        </div>

        {/* Features Grid */}
        <div className="max-w-5xl mx-auto overflow-hidden rounded-xl border border-gray-200">
          <div className="grid md:grid-cols-2">
            {features.map((feature, index) => (
              <div
                key={feature.id}
                className={`
                  bg-white p-8 hover:bg-orange-50/50 transition-colors relative
                  ${index % 2 !== 0 ? "border-l border-gray-200" : ""}
                  ${index < 2 ? "border-b border-gray-200" : ""}
                `}
              >
                <div className="w-full h-1/2 rounded-xl overflow-hidden mb-6">
                  <Image
                    src={feature.image}
                    alt={feature.title}
                    width={200}
                    height={100}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                  {feature.title}
                </h3>
                <p className="text-lg text-gray-600 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HowItWorks;
