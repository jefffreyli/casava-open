import React from "react";
import Image from "next/image";

interface BaseSixtyFourImageProps {
  src: string | string[];
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  priority?: boolean;
  onError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  currentIndex?: number;
}

const isDataUri = (url: string): boolean => {
  return url.startsWith("data:image/");
};

const findNextValidImage = (
  sources: string | string[],
  startIndex: number = 0
): string | null => {
  const urls = Array.isArray(sources) ? sources : [sources];
  if (urls.length === 0) return null;

  // Start from the current index and wrap around
  for (let i = 0; i < urls.length; i++) {
    const index = (startIndex + i) % urls.length;
    if (!isDataUri(urls[index])) {
      return urls[index];
    }
  }
  return null;
};

export default function BaseSixtyFourImage({
  src,
  alt,
  width,
  height,
  fill = false,
  className = "",
  priority = false,
  onError,
  currentIndex = 0,
}: BaseSixtyFourImageProps) {
  const validImageUrl = findNextValidImage(src, currentIndex);

  // If no valid images found, show placeholder
  if (!validImageUrl) {
    return (
      <div
        className={`${className} bg-gray-200 flex items-center justify-center`}
        style={fill ? { width: "100%", height: "100%" } : undefined}
      >
        <span className="text-gray-400">No image</span>
      </div>
    );
  }

  // For regular URLs, use Next.js Image component
  return (
    <Image
      src={validImageUrl}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      className={className}
      priority={priority}
      onError={onError}
    />
  );
}
