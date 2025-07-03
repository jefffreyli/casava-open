import React from "react";

interface RightFeatureProps {
  sectionLabel: string;
  sectionIcon: React.ReactNode;
  title: string;
  description: string;
  image: React.ReactNode;
  imageAlt: string;
}

const RightFeature: React.FC<RightFeatureProps> = ({
  sectionLabel,
  sectionIcon,
  title,
  description,
  image,
  imageAlt,
}) => {
  return (
    <div className="flex flex-col lg:flex-row items-center gap-12">
      {/* Left Side - Image */}
      <div className="w-full lg:w-1/2">
        <div className="w-full aspect-[4/3] bg-gray-100 rounded-2xl overflow-hidden">
          <span
            className="w-full h-full flex items-center justify-center"
            aria-label={imageAlt}
          >
            {image}
          </span>
        </div>
      </div>
      {/* Right Side - Text */}
      <div className="w-full lg:w-1/2">
        {/* Label with icon */}
        <div className="flex items-center mb-6">
          <span className="inline-flex items-center justify-center w-8 h-8 bg-orange-100 rounded-md mr-2">
            {sectionIcon}
          </span>
          <span className="text-orange-600 font-medium text-base tracking-wide">
            {sectionLabel}
          </span>
        </div>
        {/* Title */}
        <h3 className="text-2xl md:text-3xl font-semibold text-gray-900 mb-4">
          {title}
        </h3>
        {/* Description */}
        <p className="text-lg text-gray-600 leading-relaxed">{description}</p>
      </div>
    </div>
  );
};

export default RightFeature;
