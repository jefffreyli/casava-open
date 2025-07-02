import React from "react";
import Image from "next/image";
import Link from "next/link";

const CTA = () => {
  return (
    <section>
      <div className="max-w-7xl mx-auto text-center px-12 py-40 bg-gradient-to-br from-orange-50 via-gray-50 to-orange-50">
        <div className="flex flex-col items-center justify-center">
          <div>
            <p className="text-orange-600 text-sm uppercase tracking-wide mb-4 font-medium">
              Ready to find your next home?
            </p>
            <h2 className="text-3xl md:text-5xl font-semibold text-gray-900 mb-10">
              Find your next sublet in days, not weeks.
            </h2>

            <div className="mb-12">
              {/* Subtext */}
              <p className="text-gray-600 text-sm mb-3">
                The entire mid-term rental market in your hand. Free to try, no
                credit card required.
              </p>
              <p className="text-gray-500 text-sm mb-3">
                Join hundreds of students who&apos;ve had unregrettable
                experiences.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center space-y-4">
            <button
              className="inline-flex items-center justify-center rounded-full bg-orange-600 px-8 py-4 text-lg font-medium text-white transition-colors hover:bg-[#EB3F00] w-auto mb-12"
              aria-label="Get started"
            >
              <Image
                src="/favicon.svg"
                alt="Casava"
                width={20}
                height={20}
                className="mr-3"
              />
              Start for $0
            </button>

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
      </div>
    </section>
  );
};

export default CTA;
