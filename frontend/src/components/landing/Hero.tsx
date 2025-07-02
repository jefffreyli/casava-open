import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDownIcon, PlayIcon } from "@heroicons/react/24/outline";
import BeforeAfterSlider from "./BeforeAfterSlider";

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

const rotatingWords = [
  "finals",
  "med school",
  "leetcode",
  "interviews",
  "lecturing",
];

const Hero = () => {
  const [currentWordIndex, setCurrentWordIndex] = useState(0);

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

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6 lg:px-8 bg-white bg-gradient-to-br from-orange-100 via-red-50 to-rose-100">
      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-x-8 gap-y-4 lg:grid-cols-2">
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

          <div className="text-base md:text-lg text-gray-600 py-2">
            Finding a mid-term rental you love shouldn&apos;t be harder than{" "}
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

          <p className="max-w-xl text-base text-gray-600 pb-2">
            Don&apos;t just search. Gain an unbeatable advantage with Casava and
            ensure your next move is the right one.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col gap-3 py-2 sm:flex-row">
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
  );
};

export default Hero;
