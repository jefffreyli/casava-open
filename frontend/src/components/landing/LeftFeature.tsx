import React from "react";

interface LeftFeatureProps {
  sectionLabel: string;
  sectionIcon: React.ReactNode;
  title: string;
  description: string;
  image: React.ReactNode;
  imageAlt: string;
}

const LeftFeature: React.FC<LeftFeatureProps> = ({
  sectionLabel,
  sectionIcon,
  title,
  description,
  image,
  imageAlt,
}) => {
  return (
    <section className="max-w-7xl mx-auto px-4 py-6 flex flex-col lg:flex-row items-center gap-6">
      {/* Left Side - Text */}
      <div className="w-full lg:w-1/2 bg-white rounded-md p-3">
        {/* Label with icon */}
        <div className="flex items-center mb-3">
          <span className="inline-flex items-center justify-center w-8 h-8 bg-orange-100 rounded-md mr-2">
            {sectionIcon}
          </span>
          <span className="text-orange-600 text-base tracking-wide">
            {sectionLabel}
          </span>
        </div>
        {/* Title */}
        <h2 className="text-2xl text-gray-900 mb-2">{title}</h2>
        {/* Description */}
        <p className="text-gray-600 leading-relaxed text-sm">{description}</p>
      </div>
      {/* Right Side - Image */}
      <div className="w-full lg:w-1/2 flex justify-center items-center">
        <div className="w-full h-56 bg-gray-100 rounded-2xl flex items-center justify-center overflow-hidden">
          <span
            className="w-full h-full flex items-center justify-center"
            aria-label={imageAlt}
          >
            {image}
          </span>
        </div>
      </div>
    </section>
  );
};

export default LeftFeature;
