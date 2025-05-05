import React from 'react';
import Image from 'next/image';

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
  const processedSrc = src.startsWith('https://data:') 
    ? src.replace('https://', '') 
    : src;
  
  // Check if it's a base64 data URI
  const isBase64 = processedSrc.startsWith('data:');

  if (isBase64) {
    // For base64 images, use a regular img tag with additional styling to match Image behavior
    return fill ? (
      <div className="absolute inset-0">
        <img
          src={processedSrc}
          alt={alt}
          className={`${className || ''} object-cover w-full h-full`}
          onError={onError}
        />
      </div>
    ) : (
      <img
        src={processedSrc}
        alt={alt}
        width={width}
        height={height}
        className={className}
        onError={onError}
      />
    );
  }

  // For regular URLs, use Next.js Image component
  return (
    <Image
      src={processedSrc}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      className={className}
      priority={priority}
      unoptimized={true}
      onError={onError}
    />
  );
};

export default BaseSixtyFourImage;