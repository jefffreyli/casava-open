"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { ArrowRight, Sparkles, Users } from "lucide-react";
import CustomVideoPlayer from "./CustomVideoPlayer";
import TrustedByOrganizations from "./TrustedByOrganizations";
import { Footer } from "../layout/Footer";
import Testimonials from "./Testimonials";
import CTA from "./CTA";
import HowItWorks from "./HowItWorks";
import TheProblem from "./TheProblem";
import CurrentSolutions from "./CurrentSolutions";
import Features from "./Features";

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
      <HowItWorks />
      <Features />
      <Testimonials />
      <CTA />
      <Footer />
    </div>
  );
};

export default LandingPage;
