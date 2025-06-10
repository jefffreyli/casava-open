"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { ArrowRight, Sparkles, Users } from "lucide-react";
import CustomVideoPlayer from "./CustomVideoPlayer";
import TrustedByOrganizations from "./TrustedByOrganizations";

const LandingPage = () => {
  const [scrollPosition, setScrollPosition] = useState(0);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);

    const handleScroll = () => {
      setScrollPosition(window.scrollY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const getGradient = () => {
    if (!isClient) return "";

    const scrollProgress = Math.min(
      1,
      scrollPosition / (window.innerHeight * 4)
    );

    const startColor = `rgba(221, 77, 0, ${0.02 + scrollProgress * 0.03})`;
    const endColor = `rgba(221, 77, 0, ${0.03 + scrollProgress * 0.05})`;

    return `linear-gradient(to bottom, ${startColor}, ${endColor})`;
  };

  // Testimonials data
  const testimonials = [
    {
      id: 1,
      name: "Keith Williams",
      title: "Head of Engineering, Cal.com",
      avatar: "/api/placeholder/40/40",
      content:
        "Casava's approach to localization - they just build features, and translations happen automatically in 30 languages.",
    },
    {
      id: 2,
      name: "Ramon Sanchez",
      title: "Co-founder, EvryThink",
      avatar: "/api/placeholder/40/40",
      content:
        "With Casava, our complex fintech app is available to everyone, and we didn't need a massive team or budget to make it happen.",
    },
    {
      id: 3,
      name: "Iullia Shnai",
      title: "Founder, Papermark",
      avatar: "/api/placeholder/40/40",
      content:
        "With Casava, we translated 80 files instantly, and now our docs are automatically available in multiple languages.",
    },
    {
      id: 4,
      name: "Sebastiaan van Leeuwen",
      title: "Product Manager, Truely",
      avatar: "/api/placeholder/40/40",
      content:
        "With Casava, Dutch reads naturally, Russian fits our UI perfectly, and our brand voice stays consistent.",
    },
    {
      id: 5,
      name: "Pete Koomen",
      title: "Group Partner, Y Combinator",
      avatar: "/api/placeholder/40/40",
      content:
        "Casava's approach reminds me of how Stripe revolutionized payments – making a complex process invisible to developers.",
    },
    {
      id: 6,
      name: "Alex Chen",
      title: "Co-founder, Jarvi",
      avatar: "/api/placeholder/40/40",
      content:
        "Before Casava, we couldn't serve our Spanish and Brazilian markets effectively. Now it's seamless.",
    },
  ];

  // Create duplicated arrays for seamless scrolling
  const leftColumnData = testimonials.slice(0, 3);
  const rightColumnData = testimonials.slice(3);

  // Triple the content for seamless infinite scroll
  const leftCards = [...leftColumnData, ...leftColumnData, ...leftColumnData];
  const rightCards = [
    ...rightColumnData,
    ...rightColumnData,
    ...rightColumnData,
  ];

  return (
    <div className="w-full">
      {/* Main Hero Section */}
      <div
        className="w-full h-screen overflow-hidden flex flex-col relative"
        style={{ background: getGradient() }}
      >
        {/* Background geometric shapes */}
        <div className="absolute inset-0 overflow-hidden bg-white">
          <motion.div
            className="absolute top-32 right-10 w-80 h-80"
            style={{
              clipPath: "polygon(0% 0%, 85% 0%, 100% 85%, 15% 100%)",
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
          />
          <motion.div
            className="absolute top-60 right-32 w-48 h-48 border border-primary/5"
            style={{
              clipPath: "polygon(0% 0%, 90% 0%, 100% 90%, 10% 100%)",
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.7 }}
          />
          <motion.div
            className="absolute bottom-32 right-20 w-32 h-32 border border-primary/5 bg-primary/5"
            style={{
              clipPath: "polygon(0% 0%, 95% 0%, 100% 95%, 5% 100%)",
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.9 }}
          />
        </div>

        <div className="flex-grow flex items-center justify-center px-4 relative z-10">
          <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left side - Content */}
            <div className="lg:col-span-5 flex flex-col justify-center">
              <div className="flex justify-start mb-6">
                <Image
                  src="/casava.svg"
                  alt="Casava"
                  width={120}
                  height={24}
                  className="h-6"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    img.onerror = null;
                    img.src =
                      "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjQwIiB2aWV3Qm94PSIwIDAgMTIwIDQwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0yMCAxMEMyMCAxMCAzMCAyMCAyMCAzMEMxMCA0MCAwIDMwIDAgMzBDMCAzMCAxMCAyMCAyMCAxMFoiIGZpbGw9IiNkZDRkMDAiLz48dGV4dCB4PSIzMCIgeT0iMjgiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZpbGw9IiNkZDRkMDAiPkNhc2F2YTwvdGV4dD48L3N2Zz4=";
                  }}
                />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <h1 className="text-3xl lg:text-4xl font-semibold mb-4 text-gray-800 leading-snug">
                  Finding sublets shouldn&apos;t be harder than a 4 hour
                  super-day.
                </h1>
                <p className="text-base lg:text-lg text-gray-600 mb-6 leading-relaxed">
                  The search engine for sublets. Find your temporary home in one
                  tab, not twenty.
                </p>
              </motion.div>

              {/* Buttons */}
              <motion.div
                className="flex flex-col sm:flex-row gap-4 mb-8"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <button className="inline-flex items-center space-x-2 px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-all duration-300 group">
                  <Sparkles className="w-5 h-5" />
                  <span>See a demo</span>
                </button>

                <button className="inline-flex items-center space-x-2 bg-primary px-8 py-3 rounded-lg text-white hover:bg-primary-dark transition-all duration-300 group">
                  <span className="font-medium">Create a free account</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" />
                </button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
              >
                <TrustedByOrganizations />
              </motion.div>
            </div>

            {/* Right side - Video */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="lg:col-span-7 flex items-center justify-center"
            >
              <div className="relative w-full aspect-video overflow-hidden rounded-lg border border-gray-200/50 shadow-sm">
                <CustomVideoPlayer videoSrc="/demo.mp4" />
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="bg-white py-20 border-t border-gray-200/50">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
            {/* Left Content */}
            <div className="lg:sticky lg:top-20">
              <button className="inline-flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-full text-sm mb-8 hover:bg-gray-50 transition-colors">
                <Users className="w-4 h-4" />
                <span>What residents say</span>
              </button>

              <h2 className="text-3xl lg:text-4xl font-semibold mb-6 leading-tight text-gray-800">
                Loved by interns
              </h2>

              <p className="text-base lg:text-lg text-gray-600 mb-8 leading-relaxed">
                Join thousands of people who trust Casava for saving them time.
              </p>

              <div className="flex flex-col sm:flex-row gap-4">
                <button className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-all duration-300">
                  <span>See pricing</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </button>

                <button className="inline-flex items-center justify-center bg-primary px-8 py-3 rounded-lg text-white font-medium hover:bg-primary-dark transition-all duration-300">
                  <span>Create an account</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </button>
              </div>
            </div>

            {/* Right - Scrolling Cards */}
            <div className="relative">
              {/* Fade overlays */}
              <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-white to-transparent z-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-white to-transparent z-10 pointer-events-none" />

              <div className="grid grid-cols-2 gap-4 h-[600px] overflow-hidden">
                {/* Left Column - Scrolling Up */}
                <div className="flex flex-col space-y-4">
                  <motion.div
                    className="flex flex-col space-y-4"
                    animate={{
                      y: [0, -(leftCards.length / 3) * 180],
                    }}
                    transition={{
                      duration: 30,
                      repeat: Infinity,
                      ease: "linear",
                      repeatType: "loop",
                    }}
                    whileHover={{ animationPlayState: "paused" }}
                  >
                    {leftCards.map((testimonial, index) => (
                      <div
                        key={`left-${index}`}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-6 hover:bg-gray-100 hover:border-primary/20 transition-colors cursor-pointer min-h-[164px]"
                      >
                        <p className="text-gray-700 mb-4 leading-relaxed">
                          {testimonial.content}
                        </p>
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-sm font-medium text-primary">
                              {testimonial.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium text-gray-900">
                              {testimonial.name}
                            </div>
                            <div className="text-sm text-gray-600">
                              {testimonial.title}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                </div>

                {/* Right Column - Scrolling Down */}
                <div className="flex flex-col space-y-4">
                  <motion.div
                    className="flex flex-col space-y-4"
                    animate={{
                      y: [-(rightCards.length / 3) * 180, 0],
                    }}
                    transition={{
                      duration: 30,
                      repeat: Infinity,
                      ease: "linear",
                      repeatType: "loop",
                    }}
                    whileHover={{ animationPlayState: "paused" }}
                  >
                    {rightCards.map((testimonial, index) => (
                      <div
                        key={`right-${index}`}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-6 hover:bg-gray-100 hover:border-primary/20 transition-colors cursor-pointer min-h-[164px]"
                      >
                        <p className="text-gray-700 mb-4 leading-relaxed">
                          {testimonial.content}
                        </p>
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-sm font-medium text-primary">
                              {testimonial.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium text-gray-900">
                              {testimonial.name}
                            </div>
                            <div className="text-sm text-gray-600">
                              {testimonial.title}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full py-4 px-4 border-t border-gray-200/50 bg-white">
        <div className="max-w-7xl mx-auto text-gray-500 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span className="text-sm">© 2025 Casava, all rights reserved</span>
          <a
            href="https://www.linkedin.com/feed/update/urn:li:activity:7312563394744647680/"
            className="text-primary flex hover:underline justify-center items-center gap-2 text-sm"
            target="_blank"
            rel="noopener noreferrer"
          >
            More about us <LinkedinLogo size={16} />
          </a>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
