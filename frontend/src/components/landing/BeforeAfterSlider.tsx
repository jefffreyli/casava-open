"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";

const BeforeAfterSlider = () => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [isHoveringRight, setIsHoveringRight] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback(() => {
    setIsDragging(true);
  }, []);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percentage = (x / rect.width) * 100;

      // Update hover state based on mouse position
      setIsHoveringRight(percentage >= 50);

      if (!isDragging) return;
      setSliderPosition(Math.min(Math.max(percentage, 0), 100));
    },
    [isDragging]
  );

  // Add global mouse events when dragging
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percentage = (x / rect.width) * 100;

      // Update hover state based on mouse position
      setIsHoveringRight(percentage >= 50);

      if (!isDragging) return;
      setSliderPosition(Math.min(Math.max(percentage, 0), 100));
    };

    const handleGlobalMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener("mousemove", handleGlobalMouseMove);
      document.addEventListener("mouseup", handleGlobalMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleGlobalMouseMove);
      document.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [isDragging]);

  const handleMouseLeave = () => {
    setIsHoveringRight(false);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[530px] overflow-hidden rounded-lg cursor-col-resize select-none"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      {/* Before Image (Full) */}
      <div className="absolute inset-0">
        <Image
          src="/after.png"
          alt="Before Casava"
          fill
          className="object-cover"
          onError={(e) => {
            const img = e.target as HTMLImageElement;
            img.onerror = null;
            img.src =
              "https://images.unsplash.com/photo-1551836022-deb4988cc6c0?q=80&w=1000&auto=format&fit=crop";
          }}
        />
        <div className="absolute inset-0"></div>
      </div>

      {/* After Image (Clipped) */}
      <div
        className="absolute inset-0"
        style={{
          clipPath: `inset(0 ${100 - sliderPosition}% 0 0)`,
        }}
      >
        <Image
          src="/before.png"
          alt="After Casava"
          fill
          className="object-cover"
          onError={(e) => {
            const img = e.target as HTMLImageElement;
            img.onerror = null;
            img.src =
              "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?q=80&w=1026&auto=format&fit=crop";
          }}
        />
        <div className="absolute inset-0"></div>
      </div>

      {/* Slider Line and Handle */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-white"
        style={{
          left: `${sliderPosition}%`,
          transform: "translateX(-50%)",
        }}
      >
        {/* Slider Handle */}
        <div
          className="absolute top-1/2 left-1/2 w-8 h-8 bg-white rounded-full border-2 border-gray-300 cursor-col-resize transform -translate-x-1/2 -translate-y-1/2 hover:scale-110 transition-transform"
          onMouseDown={handleMouseDown}
        >
          <div className="absolute inset-2 bg-gray-200 rounded-full"></div>
        </div>
      </div>

      {/* Labels */}
      <div
        className="absolute top-4 left-4 bg-black/60 text-white text-sm px-3 py-1 rounded-full transition-opacity"
        style={{
          opacity: sliderPosition < 20 ? 1 : 0.3,
        }}
      >
        Before Casava
      </div>
      <div
        className="absolute top-4 right-4 bg-black/60 text-white text-sm px-3 py-1 rounded-full transition-opacity"
        style={{
          opacity: sliderPosition > 80 || isHoveringRight ? 1 : 0.3,
        }}
      >
        After Casava
      </div>
    </div>
  );
};

export default BeforeAfterSlider;
