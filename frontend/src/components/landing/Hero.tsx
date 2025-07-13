import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDownIcon, PlayIcon } from "@heroicons/react/24/outline";
import BeforeAfterSlider from "./BeforeAfterSlider";
import WaitlistComponent from "./WaitlistComponent";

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
    <section className="relative bg-white overflow-hidden">
      {/* Decorative noise gradients */}
      <div className="absolute top-0 left-0 w-[600px] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div className="absolute inset-0 bg-[#0063E0]/20 [mask-image:radial-gradient(farthest-side_at_center,white,transparent)] mix-blend-multiply">
          <svg className="absolute inset-0 w-full h-full opacity-50" viewBox="0 0 600 600">
            <defs>
              <filter id="noiseFilter">
                <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" stitchTiles="stitch"/>
                <feColorMatrix type="saturate" values="0"/>
              </filter>
            </defs>
            <rect width="100%" height="100%" filter="url(#noiseFilter)"/>
          </svg>
        </div>
      </div>
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] translate-x-1/2 translate-y-1/2 pointer-events-none">
        <div className="absolute inset-0 bg-[#0040B0]/10 [mask-image:radial-gradient(farthest-side_at_center,white,transparent)] mix-blend-multiply">
          <svg className="absolute inset-0 w-full h-full opacity-50" viewBox="0 0 600 600">
            <defs>
              <filter id="noiseFilter2">
                <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" stitchTiles="stitch"/>
                <feColorMatrix type="saturate" values="0"/>
              </filter>
            </defs>
            <rect width="100%" height="100%" filter="url(#noiseFilter2)"/>
          </svg>
        </div>
      </div>

      <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6 lg:px-8">
        <div className="relative z-10 mx-auto grid w-full max-w-[77rem] grid-cols-1 items-center gap-x-8 gap-y-4 lg:grid-cols-2">
          {/* Left side - Content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="flex flex-col space-y-2 mr-10 text-center lg:text-left items-center lg:items-start"
          >
            <h1 className="text-4xl text-gray-700 md:text-5xl font-semibold leading-tight tracking-tight">
              Every possible home, vetted for you.
            </h1>

            <div className="text-base md:text-lg text-gray-600">
              Finding a place you love shouldn&apos;t be harder than{" "}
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

            <p className="max-w-md text-sm text-gray-600">
              Due diligence is overrated. Gain an unbeatable advantage with Casava
              in only one tab.
            </p>

            {/* CTA Buttons */}
            {/* <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-xl bg-[#0063E0] px-6 py-3 text-base font-medium text-white transition-colors hover:bg-[#0086FB]"
              >
                <Image
                  src="/logo.svg"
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
            </div> */}

            {/* Waitlist Component */}
            <div className="w-full max-w-md pt-2">
              <WaitlistComponent />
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
    </section>
  );
};

export default Hero;
