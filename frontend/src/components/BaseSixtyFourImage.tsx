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
  // Process the image source
  const processedSrc = React.useMemo(() => {
    if (!src) return "";

    // Handle data URIs
    if (src.startsWith("data:")) {
      return src;
    }

    // Fix URLs that incorrectly combine https:// with data: URIs
    if (src.startsWith("https://data:")) {
      return src.replace("https://", "");
    }

    // Handle regular URLs (http, https, relative paths)
    if (
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("/")
    ) {
      return src;
    }

    // Handle relative paths without leading slash
    if (!src.startsWith("/")) {
      return `/${src}`;
    }

    return src;
  }, [src]);

  // Default error handler if none provided
  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const target = e.target as HTMLImageElement;
    target.onerror = null;
    target.src = "https://placehold.co/600x400?text=No+Image";

    if (onError) {
      onError(e);
    }
  };

  if (!processedSrc) {
    return (
      <div
        className={`${className} bg-gray-200 flex items-center justify-center`}
      >
        <span className="text-gray-400">No image</span>
      </div>
    );
  }

  return (
    <Image
      src={processedSrc}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      className={className}
      priority={priority}
      onError={handleError}
      unoptimized={true}
    />
  );
};

export default BaseSixtyFourImage;
