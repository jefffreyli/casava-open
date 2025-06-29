import React from "react";
import Image from "next/image";

const CTA = () => {
  return (
    <section className="flex flex-col items-center justify-center w-full py-16 px-4">
      <div className="max-w-4xl w-full mx-auto">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          {/* Main Heading */}
          <h1 className="text-3xl md:text-4xl font-medium text-gray-900 mb-6">
            Find your next sublet in days, not weeks.
          </h1>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-6">
            <button
              className="inline-flex items-center justify-center rounded-xl bg-orange-600 px-6 py-3 text-base font-medium text-white transition-colors hover:bg-[#EB3F00]"
              aria-label="Get started"
              tabIndex={0}
              onClick={() => {
                /* handle click here */
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  /* handle click here */
                }
              }}
            >
              <Image
                src="/favicon.svg"
                alt="Casava"
                width={18}
                height={18}
                className="mr-2"
              />
              Get Started
            </button>

            <button
              className="inline-flex items-center justify-center rounded-xl bg-white border border-gray-300 px-6 py-3 text-base font-medium text-gray-700 transition-colors hover:bg-gray-50"
              aria-label="Learn more"
              tabIndex={0}
            >
              Learn More
            </button>
          </div>

          {/* Subtext */}
          <p className="text-gray-600 text-sm mb-3">
            The entire mid-term rental market in your hand. Free to try, no
            credit card required.
          </p>
          <p className="text-gray-500 text-sm mb-6">
            Join hundreds of students who&apos;ve had unregrettable experiences.
          </p>

          {/* Trust Indicators */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-gray-500">
            <div className="flex items-center">
              <span className="text-yellow-400 mr-1">★★★★★</span>
              <span>4.9 rating</span>
            </div>
            <div className="flex items-center">
              <span className="mr-1">👥</span>
              <span>300+ students</span>
            </div>
            <div className="flex items-center">
              <span className="mr-1">🏠</span>
              <span>20,000+ listings</span>
            </div>
            <div className="flex items-center">
              <span className="mr-1">🎓</span>
              <span>100+ colleges</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTA;
