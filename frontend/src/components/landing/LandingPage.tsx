import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { CheckCircle } from "lucide-react";
import CustomVideoPlayer from "./CustomVideoPlayer";
import TrustedByOrganizations from "./TrustedByOrganizations";

const LandingPage = () => {
  const [scrollPosition, setScrollPosition] = useState(0);
  const [isClient, setIsClient] = useState(false);
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");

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

    const startColor = `rgba(221, 77, 0, ${0.03 + scrollProgress * 0.07})`;
    const endColor = `rgba(221, 77, 0, ${0.06 + scrollProgress * 0.1})`;

    return `linear-gradient(to bottom, ${startColor}, ${endColor})`;
  };

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();

    if (!email) {
      setError("Please enter your email address");
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");

      const response = await fetch(`${process.env.EXPRESS_LOCAL_API_URL}/waitlist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          firstName: "Waitlist", // Default value since we're not collecting first name
          lastName: "User", // Default value since we're not collecting last name
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to join waitlist");
      }

      // Success! Show animation
      setIsSuccess(true);

      // Reset form after 5 seconds
      setTimeout(() => {
        setIsSuccess(false);
        setEmail("");
      }, 5000);
    } catch (err: unknown) {
      const error =
        err instanceof Error ? err.message : "An unknown error occurred";
      setError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="w-full h-screen overflow-hidden flex flex-col"
      style={{ background: getGradient() }}
    >
      <div className="flex-grow flex items-center justify-center px-4">
        <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left side - Content */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="flex justify-start mb-4">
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
              <h1 className="text-3xl lg:text-4xl font-bold mb-3 text-gray-800">
                Finding sublets shouldn&apos;t be harder than a 4 hour
                super-day.
              </h1>
              <p className="text-base lg:text-lg text-gray-600 mb-6">
                The search engine for sublets. Find your temporary home in one
                tab, not twenty.
              </p>
            </motion.div>

            {/* join waitlist form */}
            <motion.div
              className="w-full mb-6"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <AnimatePresence mode="wait">
                {isSuccess ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="bg-green-50 border border-green-100 rounded-md p-6 text-center"
                  >
                    <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
                    <h3 className="text-lg font-medium text-green-800 mb-1">
                      Thank you for joining!
                    </h3>
                    <p className="text-green-600">
                      We&apos;`ll keep you updated on our launch.
                    </p>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    className="flex items-center border-1 border-gray-300 max-w-lg rounded-md overflow-hidden"
                    onSubmit={handleSubmit}
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                  >
                    <input
                      type="email"
                      name="email"
                      placeholder="Your Email Address"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full py-3 px-4 text-gray-800 bg-none text-base focus:outline-none border-none flex-grow"
                    />
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="whitespace-nowrap m-2 bg-primary rounded-md text-white px-6 py-3 text-sm font-medium hover:bg-primary/90 transition-all duration-200 disabled:opacity-70"
                    >
                      {isSubmitting ? "Submitting..." : "Join Waitlist"}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              {error && !isSuccess && (
                <p className="text-red-500 text-sm mt-2">{error}</p>
              )}
            </motion.div>

            <motion.div
              className="mt-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <TrustedByOrganizations />
            </motion.div>
          </div>

          {/* Right side - Video */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="lg:col-span-7 flex items-center justify-center"
          >
            <div className="relative w-full aspect-video overflow-hidden rounded-lg border border-gray-200/50 shadow-sm">
              <CustomVideoPlayer videoSrc="/demo.mp4" />
            </div>
          </motion.div>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full py-4 px-4 border-t border-gray-200/50">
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
