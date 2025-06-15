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
    <section className="max-w-7xl mx-auto px-4 py-16 flex flex-col lg:flex-row items-center gap-12">
      {/* Left Side */}
      <div className="w-full lg:w-1/2 flex flex-col items-start">
        {/* Label with icon */}
        <div className="flex items-center mb-4">
          <span className="inline-flex items-center justify-center w-10 h-10 bg-primary rounded-lg mr-3">
            {sectionIcon}
          </span>
          <span className="text-primary font-semibold text-lg tracking-wide">
            {sectionLabel}
          </span>
        </div>
        {/* Title */}
        <h2 className="text-4xl font-bold text-gray-900 mb-4">{title}</h2>
        {/* Description */}
        <p className="text-lg text-gray-700 mb-8 max-w-md">{description}</p>
      </div>
      {/* Right Side */}
      <div className="w-full lg:w-1/2 flex justify-center items-center">
        <div className="w-full h-72 bg-gray-100 rounded-2xl shadow-md flex items-center justify-center">
          {/* Image */}
          <span
            className="w-3/4 h-3/4 flex items-center justify-center"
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
