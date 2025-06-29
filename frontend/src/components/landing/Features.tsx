import React from "react";
import Link from "next/link";
import LeftFeature from "./LeftFeature";
import RightFeature from "./RightFeature";
import Image from "next/image";

const FaviconIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 50 53"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M24.5625 32.8125H27.75V36H24.5625H21.375V32.8125H24.5625ZM27.75 32.8125V29.625V26.4375V23.25V20.0625H30.9375V23.25V26.4375V29.625V32.8125H27.75ZM21.375 32.8125H18.1875V29.625H21.375V32.8125ZM18.1875 29.625H15V26.4375V23.25V20.0625H18.1875V23.25V26.4375V29.625ZM34.125 36V32.8125H37.3125V36H34.125Z"
      fill="currentColor"
    />
  </svg>
);

const features = [
  {
    id: "deal-rankings",
    type: "left",
    sectionLabel: "Rankings",
    sectionIcon: <FaviconIcon />,
    title: "Deal Rankings",
    description:
      "Quickly see which listings offer the best value with our automatic deal ranking system. Instantly identify top deals and make smarter decisions.",
    image: (
      <Image
        src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
        alt="Deal rankings dashboard"
        className="w-full h-full object-cover rounded-xl"
        width={800}
        height={800}
      />
    ),
    imageAlt: "Deal rankings feature image",
  },
  {
    id: "instant-notifications",
    type: "right",
    sectionLabel: "Notifications",
    sectionIcon: <FaviconIcon />,
    title: "Instant Notification Alerts",
    description:
      "Get notified the moment new listings are posted. Stay ahead of the competition and never miss out on a great opportunity again.",
    image: (
      <Image
        src="https://images.unsplash.com/photo-1611224923853-80b023f02d71?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
        alt="Mobile notification alerts"
        className="w-full h-full object-cover rounded-xl"
        width={800}
        height={800}
      />
    ),
    imageAlt: "Notification alerts feature image",
  },
  {
    id: "saved-listings",
    type: "left",
    sectionLabel: "Saved Listings",
    sectionIcon: <FaviconIcon />,
    title: "Save Your Saved Listings",
    description:
      "Easily save and organize listings you're interested in. Access your saved items anytime and keep track of potential deals.",
    image: (
      <Image
        src="https://images.unsplash.com/photo-1486312338219-ce68e2c6b696?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
        alt="Organized saved listings interface"
        className="w-full h-full object-cover rounded-xl"
        width={800}
        height={800}
      />
    ),
    imageAlt: "Saved listings feature image",
  },
];

const Features = () => {
  return (
    <div className="w-full py-20">
      <div className="max-w-[68rem] mx-auto px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl md:text-5xl text-gray-900">Features</h1>
          <Link
            href="/signup"
            className="hidden md:inline-flex items-center justify-center rounded-xl bg-orange-600 px-6 py-3 text-base font-medium text-white transition-colors hover:bg-[#EB3F00]"
          >
            <span>Get Started</span>
            <span className="ml-2">→</span>
          </Link>
        </div>

        <p className="text-base text-gray-700 mb-8 max-w-2xl">
          Everything you need to find your perfect sublet, all in one place.
          Then we made it smarter.
        </p>

        <div>
          {features.map((feature) => {
            const FeatureComponent =
              feature.type === "left" ? LeftFeature : RightFeature;

            return (
              <FeatureComponent
                key={feature.id}
                sectionLabel={feature.sectionLabel}
                sectionIcon={feature.sectionIcon}
                title={feature.title}
                description={feature.description}
                image={feature.image}
                imageAlt={feature.imageAlt}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Features;
