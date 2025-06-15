import React from "react";

const CTA = () => {
  return (
    <section className="flex flex-col items-center justify-center w-full py-16 px-4 h-[75vh]">
      <div className="bg-gradient-to-br from-orange-50 via-orange-100 to-orange-200 relative rounded-3xl shadow-2xl border border-orange-200 max-w-5xl w-full mx-auto overflow-hidden min-h-[340px] flex items-center justify-center">
        {/* Frosted Glass Overlay */}
        <div
          className="absolute inset-0 bg-white/60 backdrop-blur-md"
          aria-hidden="true"
        />
        {/* Content Box */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full px-6 md:px-16 py-16">
          <h1 className="text-4xl md:text-5xl font-extrabold text-center text-black mb-8 drop-shadow-sm">
            Find your next sublet in minutes.
          </h1>
          <button
            className="mt-2 mb-4 px-8 py-3 bg-gradient-to-br from-orange-400 via-orange-600 to-primary text-white text-lg font-semibold rounded-xl border border-gray-200 shadow-lg transition hover:scale-105 hover:shadow-xl focus:outline-none"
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
            Get started
            <span aria-hidden="true" className="ml-2">
              &rarr;
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default CTA;
