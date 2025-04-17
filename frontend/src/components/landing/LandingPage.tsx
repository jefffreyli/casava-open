import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import CustomVideoPlayer from "./CustomVideoPlayer";
import TheProblem from "./TheProblem";
import TheProduct from "./TheProduct";
import TrustedByOrganizations from "./TrustedByOrganizations";
import WaitlistForm from "./WaitlistForm";
import ProblemTestimonials from "./ProblemTestimonials";
import CurrentSolutions from "./CurrentSolutions";
import Comparison from "./Comparison";

const LandingPage = () => {
  const [scrollPosition, setScrollPosition] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrollPosition(window.scrollY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const getGradient = () => {
    const baseColor = "#DD4D00"; // primary orange
    const scrollProgress = Math.min(
      1,
      scrollPosition / (window.innerHeight * 4)
    );

    // Create a continuous gradient that shifts from lighter to darker orange
    const startColor = `rgba(221, 77, 0, ${0.05 + scrollProgress * 0.1})`;
    const endColor = `rgba(221, 77, 0, ${0.1 + scrollProgress * 0.15})`;

    return `linear-gradient(to bottom, ${startColor}, ${endColor})`;
  };

  return (
    <div className="w-full min-h-screen" style={{ background: getGradient() }}>
      {/* Hero Section */}
      <section className="h-screen w-full flex flex-col items-center justify-center">
        <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 px-4">
          {/* Left side - Content */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="flex justify-start mb-4">
              <img
                src="/casava.svg"
                alt="Casava"
                className="h-6"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  img.onerror = null;
                  img.src =
                    "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjQwIiB2aWV3Qm94PSIwIDAgMTIwIDQwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0yMCAxMEMyMCAxMCAzMCAyMCAyMCAzMEMxMCA0MCAwIDMwIDAgMzBDMCAzMCAxMCAyMCAyMCAxMFoiIGZpbGw9IiNkZDRkMDAiLz48dGV4dCB4PSIzMCIgeT0iMjgiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyNCIgZm9udC13ZWlnaHQ9ImJvbGQiIGZpbGw9IiNkZDRkMDAiPkNhc2F2YTwvdGV4dD48L3N2Zz4=";
                }}
              />
            </div>
            <div className="mb-6">
              <h1 className="text-3xl lg:text-4xl font-bold mb-3 text-gray-800">
                Finding sublets shouldn't be harder than 4 hour super-day.
              </h1>
              <p className="text-base text-gray-600">
                The search engine for sublets. Find your temporary home in one
                tab, not twenty.
              </p>
            </div>

            {/* Trusted By Section - Now in hero */}
            <div className="mt-8">
              <TrustedByOrganizations />
            </div>
          </div>

          {/* Right side - Video */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-7 flex items-center justify-center"
          >
            <div className="relative w-full aspect-video overflow-hidden rounded-xl shadow-lg">
              <CustomVideoPlayer videoSrc="/demo.mp4" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Testimonials Section */}
      <section className="min-h-screen w-full flex items-center justify-center">
        <ProblemTestimonials />
      </section>

      {/* Problem Section */}
      <section className="h-screen w-full flex items-center justify-center">
        <TheProblem />
      </section>

      {/* Product Section */}
      <section className="h-screen w-full flex items-center justify-center">
        <TheProduct />
      </section>

      <Comparison />

      {/* Waitlist Section */}
      <section className="h-screen w-full flex items-center justify-center">
        <WaitlistForm />
      </section>

      {/* Footer */}
      <footer className="w-full py-8 px-4">
        <div className="max-w-7xl mx-auto text-gray-500 flex justify-between items-center">
          <span>© 2025 Casava, all rights reserved</span>
          <a
            href="https://www.linkedin.com/feed/update/urn:li:activity:7312563394744647680/"
            className="text-primary flex hover:underline justify-center items-center gap-2"
            target="_blank"
            rel="noopener noreferrer"
          >
            More about us <LinkedinLogo size={30} />
          </a>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
