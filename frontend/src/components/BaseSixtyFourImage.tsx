import React from "react";
import Image from "next/image";

interface BaseSixtyFourImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  priority?: boolean;
  onError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
}

const BaseSixtyFourImage: React.FC<BaseSixtyFourImageProps> = ({
  src,
  alt,
  width,
  height,
  fill,
  className,
  priority,
  onError,
}) => {
  // Fix URLs that incorrectly combine https:// with data: URIs
  const processedSrc = src.startsWith("https://data:")
    ? src.replace("https://", "")
    : src;

  return (
    <Image
      src={processedSrc}
      alt={alt}
      width={width || 0}
      height={height || 0}
      fill={fill}
      className={className}
      priority={priority}
      unoptimized={true} // Required for base64 images
      onError={onError}
    />
  );
};

export default BaseSixtyFourImage;
