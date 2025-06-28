"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
// LinkedIn logo will be handled with a custom SVG
import {
  ArrowRightIcon,
  SparklesIcon,
  UsersIcon,
  ChevronDownIcon,
  CheckCircleIcon,
  ChartBarIcon,
  PlayIcon,
} from "@heroicons/react/24/outline"; // Added icons
import CustomVideoPlayer from "./CustomVideoPlayer";
import TrustedByOrganizations from "./TrustedByOrganizations";
import { Footer } from "../layout/Footer";
import Testimonials from "./Testimonials";
import CTA from "./CTA";
import HowItWorks from "./HowItWorks";
import TheProblem from "./TheProblem";
import CurrentSolutions from "./CurrentSolutions";
import Features from "./Features";
import BeforeAfterSlider from "./BeforeAfterSlider";

// New component for the dynamic right side
const HeroShowcase = () => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }}
      className="relative w-full h-[450px] lg:h-[500px] flex items-center justify-center"
    >
      {/* Card 1: Main Video Call UI */}
      <div className="relative z-10 w-[85%] max-w-[380px] h-[400px] bg-white border border-gray-200 rounded-2xl p-4 flex flex-col shadow-lg">
        <div className="flex-grow w-full bg-gray-100 rounded-lg overflow-hidden">
          <Image
            src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=1976&auto=format&fit=crop"
            alt="Person in a video call"
            width={350}
            height={250}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex items-center justify-between pt-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden">
              <Image
                src="https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=1961&auto=format&fit=crop"
                alt="User avatar"
                width={32}
                height={32}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-800">
                Anna sent you a message
              </p>
              <p className="text-xs text-gray-500">2 min ago</p>
            </div>
          </div>
          <button className="text-xs font-medium text-blue-600 hover:text-blue-700">
            Reply
          </button>
        </div>
      </div>

      {/* Card 2: Top Right Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20, x: 10 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={{ duration: 0.5, delay: 0.4, ease: "easeOut" }}
        className="absolute z-20 top-0 -right-4 lg:right-0 w-48 bg-white/70 backdrop-blur-md border border-gray-200/80 rounded-2xl p-3 shadow-xl"
      >
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 flex items-center justify-center bg-green-100 rounded-full">
            <ChartBarIcon className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800">1.2k+</p>
            <p className="text-xs text-gray-500">Active renters</p>
          </div>
        </div>
      </motion.div>

      {/* Card 3: Bottom Left Testimonial */}
      <motion.div
        initial={{ opacity: 0, y: -20, x: -10 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={{ duration: 0.5, delay: 0.6, ease: "easeOut" }}
        className="absolute z-20 bottom-4 -left-4 lg:-left-10 w-60 bg-white/70 backdrop-blur-md border border-gray-200/80 rounded-2xl p-3.5 shadow-xl"
      >
        <div className="flex items-start space-x-2.5">
          <CheckCircleIcon className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-gray-700 leading-snug">
            "Finally found a clean, safe, and affordable place for my summer
            internship. A total lifesaver!"
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};

const LandingPage = () => {
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const rotatingWords = [
    "your actual midterm",
    "med school",
    "leetcode",
    "interviews",
    "lecturing",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentWordIndex(
        (prevIndex) => (prevIndex + 1) % rotatingWords.length
      );
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const scrollToBottom = () => {
    document
      .getElementById("demo-section")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const companyLogos = [
    {
      src: "/logos/companies/janestreet.png",
      alt: "Jane Street",
      size: { width: 60, height: 10 },
    },
    {
      src: "/logos/companies/meta.svg",
      alt: "Meta",
      size: { width: 40, height: 20 },
    },
    {
      src: "/logos/companies/nvidia.svg",
      alt: "Nvidia",
      size: { width: 40, height: 20 },
    },
    {
      src: "/logos/companies/github.svg",
      alt: "Github",
      size: { width: 35, height: 20 },
    },
    {
      src: "/logos/companies/palantir.svg",
      alt: "Palantir",
      size: { width: 30, height: 20 },
    },
    {
      src: "/logos/companies/apple.svg",
      alt: "Apple",
      size: { width: 32, height: 20 },
    },
    {
      src: "/logos/companies/nasa.svg",
      alt: "Nasa",
      size: { width: 70, height: 20 },
    },
    {
      src: "/logos/companies/amazon.svg",
      alt: "Amazon",
      size: { width: 35, height: 20 },
    },
  ];

  return (
    <div className="w-full bg-white">
      {/* Main Hero Section */}
      <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6 lg:px-8">
        <div className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-x-8 gap-y-4 lg:grid-cols-2">
          {/* Left side - Content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="flex flex-col space-y-2 mr-10 text-center lg:text-left items-center lg:items-start"
          >
            {/* Logo */}
            <div className="mb-2">
              <Image
                src="/casava.svg"
                alt="Casava"
                width={140}
                height={32}
                className="h-8"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  img.onerror = null;
                  img.src =
                    "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTQwIiBoZWlnaHQ9IjQwIiB2aWV3Qm94PSIwIDAgMTQwIDQwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0yMCAxMEMyMCAxMCAzMCAyMCAyMCAzMEMxMCA0MCAwIDMwIDAgMzBDMCAzMCAxMCAyMCAyMCAxMFoiIGZpbGw9IiNkZDRkMDAiLz48dGV4dCB4PSIzNSIgeT0iMjgiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZpbGw9IiNkZDRkMDAiPkNhc2F2YTwvdGV4dD48L3N2Zz4=";
                }}
              />
            </div>

            <h1 className="text-4xl md:text-5xl font-semibold leading-tight tracking-tight text-gray-900">
              Intelligence for your next sublease.
            </h1>

            <div className="text-base md:text-lg text-gray-600">
              Finding a mid-term rental you love shouldn't be harder than{" "}
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentWordIndex}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="font-medium text-gray-800"
                >
                  {rotatingWords[currentWordIndex]}
                </motion.span>
              </AnimatePresence>
            </div>

            <p className="max-w-xl text-sm">
              Don't just search. Gain an unbeatable advantage with Casava and
              ensure your next move is the right one.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-xl bg-orange-600 px-6 py-3 text-base font-medium text-white transition-colors hover:bg-[#EB3F00]"
              >
                <Image
                  src="/favicon.svg"
                  alt="Casava"
                  width={20}
                  height={20}
                  className="mr-3"
                />
                <span>Start for $0</span>
              </Link>
              <button className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-3 text-base font-medium text-gray-700 transition-colors hover:bg-gray-50">
                <PlayIcon className="mr-3 h-5 w-5" />
                <span>See a demo</span>
              </button>
            </div>

            {/* Logo Grid */}
            <div className="pt-4 w-full max-w-sm">
              <div className="grid grid-cols-4 grid-rows-2 gap-x-4 gap-y-6">
                {companyLogos.map((logo, index) => (
                  <div
                    key={index}
                    className="flex h-8 items-center justify-center grayscale opacity-50 transition hover:grayscale-0 hover:opacity-100"
                  >
                    <Image
                      src={logo.src}
                      alt={logo.alt}
                      width={logo.size.width}
                      height={logo.size.height}
                      className="object-contain"
                    />
                  </div>
                ))}
              </div>

              {/* Scroll Down Caret */}
              <div className="flex justify-center mt-6">
                <button
                  onClick={scrollToBottom}
                  aria-label="Scroll to demo video"
                  className="text-gray-400 transition-colors hover:text-gray-700"
                >
                  <motion.div
                    animate={{ y: [0, 4, 0] }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >
                    <ChevronDownIcon className="h-5 w-5" />
                  </motion.div>
                </button>
              </div>
            </div>
          </motion.div>

          {/* Right side - Interactive Before/After Slider */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="flex items-stretch h-[600px]"
          >
            <BeforeAfterSlider />
          </motion.div>
        </div>
      </main>

      {/* Existing Sections */}
      <HowItWorks />
      <Features />
      <Testimonials />
      <CTA />

      {/* Demo Video Section at the bottom */}
      <section id="demo-section" className="w-full bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-4xl px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">
              See Casava in Action
            </h2>
            <p className="mt-3 text-lg text-gray-600">
              Finding your next rental has never been this simple.
            </p>
          </div>
          <div className="relative mt-10 w-full overflow-hidden rounded-xl border border-gray-200">
            <CustomVideoPlayer videoSrc="/demo.mp4" />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default LandingPage;
