import { Wrench } from "@phosphor-icons/react/dist/ssr";
import React from "react";
import CustomVideoPlayer from "./CustomVideoPlayer";

const HowItWorks = () => {
  return (
    <div className="w-full bg-gray-50 py-16">
      <div className="flex justify-center py-20">
        <div className="max-w-5xl w-full flex flex-col items-center px-4">
          {/* Top Area */}
          <button
            className="flex items-center gap-2 px-3 py-1 mb-4 rounded-full bg-white border border-gray-200 text-xs font-medium shadow-sm hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-300"
            aria-label="How it works"
            tabIndex={0}
          >
            <Wrench />
            How it works
          </button>
          <h1 className="text-4xl md:text-5xl font-bold text-center mb-3">
            With us, appointment scheduling is easy
          </h1>
          <p className="text-center text-gray-500 mb-6 max-w-2xl">
            Effortless scheduling for business and individuals, powerful
            solutions for fast-growing modern companies.
          </p>
          {/* Steps Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
            {/* Step 1 */}
            <div className="bg-white rounded-xl shadow p-6 flex flex-col items-start min-h-[320px]">
              <span className="mb-2 px-2 py-1 rounded bg-primary text-xs font-semibold text-white">
                01
              </span>
              <h2 className="font-semibold text-lg mb-1">
                Connect your calendar
              </h2>
              <p className="text-gray-500 mb-4 text-sm">
                We'll handle all the cross-referencing, so you don't have to
                worry about double bookings.
              </p>
              <div className="flex-1 w-full flex items-center justify-center">
                <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center text-gray-300">
                  [Image]
                </div>
              </div>
            </div>
            {/* Step 2 */}
            <div className="bg-white rounded-xl shadow p-6 flex flex-col items-start min-h-[320px]">
              <span className="mb-2 px-2 py-1 rounded bg-primary text-xs font-semibold text-white">
                02
              </span>
              <h2 className="font-semibold text-lg mb-1">
                Set your availability
              </h2>
              <p className="text-gray-500 mb-4 text-sm">
                Want to block off weekends? Set up any buffers? We make that
                easy.
              </p>
              <div className="flex-1 w-full flex items-center justify-center">
                <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300">
                  [Image]
                </div>
              </div>
            </div>
            {/* Step 3 */}
            <div className="bg-white rounded-xl shadow p-6 flex flex-col items-start min-h-[320px]">
              <span className="mb-2 px-2 py-1 rounded bg-primary text-xs font-semibold text-white">
                03
              </span>
              <h2 className="font-semibold text-lg mb-1">Choose how to meet</h2>
              <p className="text-gray-500 mb-4 text-sm">
                It could be a video chat, phone call, or a walk in the park!
              </p>
              <div className="flex-1 w-full flex items-center justify-center">
                <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300">
                  [Image]
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="relative max-w-5xl mx-auto aspect-video overflow-hidden rounded-lg border border-gray-200/50 shadow-sm">
        <CustomVideoPlayer videoSrc="/demo.mp4" />
      </div>
    </div>
  );
};

export default HowItWorks;
