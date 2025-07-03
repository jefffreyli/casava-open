import React from "react";
import CustomVideoPlayer from "./CustomVideoPlayer";

const DemoVideo = () => {
  return (
    <section id="demo-section" className="w-full bg-white py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-gray-900 sm:text-4xl">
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
  );
};

export default DemoVideo;
