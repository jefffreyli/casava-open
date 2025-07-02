"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";

const slides = [
  {
    id: "smart-search",
    title: "Smart Search & Matching",
    description:
      "Stop endlessly scrolling through listings. Our AI understands your preferences and automatically surfaces the best matches, saving you hours of search time. Get personalized recommendations that actually match what you're looking for.",
    image:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    alt: "Smart search and matching visualization",
  },
  {
    id: "real-time",
    title: "Real-time Market Insights",
    description:
      "Never miss a great deal again. Get instant notifications when new listings match your criteria, with AI-powered insights that help you understand if it's a good value. Stay ahead of other renters with real-time updates.",
    image:
      "https://images.unsplash.com/photo-1611224923853-80b023f02d71?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    alt: "Real-time market insights dashboard",
  },
  {
    id: "verification",
    title: "Verified & Protected",
    description:
      "Say goodbye to scams and fake listings. Every property on Casava is verified and updated in real-time. Our AI assistant helps you make confident decisions by analyzing pricing trends, neighborhood insights, and property features.",
    image:
      "https://images.unsplash.com/photo-1486312338219-ce68e2c6b696?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    alt: "Verification and protection features",
  },
];

export default function Features() {
  const [activeSlide, setActiveSlide] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const triggerRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observers: IntersectionObserver[] = [];

    triggerRefs.current.forEach((trigger, index) => {
      if (trigger) {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                setActiveSlide(index);
              }
            });
          },
          {
            threshold: 0.5,
            rootMargin: "-20% 0px -20% 0px",
          }
        );

        observer.observe(trigger);
        observers.push(observer);
      }
    });

    return () => {
      observers.forEach((observer) => observer.disconnect());
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative bg-white max-w-7xl mx-auto">
      <div className="text-center">
        <h2 className="text-4xl md:text-5xl font-semibold text-gray-900 underline underline-offset-12 decoration-orange-500">
          Casava changes how you find sublets.
        </h2>
      </div>
      <div className="sticky top-0 h-screen flex items-center justify-center">
        <div className="">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Content Side */}
            <div className="space-y-6 order-2 lg:order-1">
              <div className="relative min-h-[200px]">
                {slides.map((slide, index) => (
                  <div
                    key={slide.id}
                    className={`transition-all duration-700 ease-in-out ${
                      index === activeSlide
                        ? "opacity-100 translate-y-0"
                        : "opacity-0 translate-y-4 absolute inset-0"
                    }`}
                  >
                    <h3 className="text-3xl font-semibold text-gray-900 mb-6">
                      {slide.title}
                    </h3>
                    <p className="text-gray-600 text-lg leading-relaxed">
                      {slide.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Image Side */}
            <div className="order-1 lg:order-2 relative">
              {slides.map((slide, index) => (
                <div
                  key={slide.id}
                  className={`transition-all duration-700 ease-in-out ${
                    index === activeSlide
                      ? "opacity-100 scale-100"
                      : "opacity-0 scale-95 absolute inset-0"
                  }`}
                >
                  <Image
                    src={slide.image}
                    alt={slide.alt}
                    width={800}
                    height={600}
                    className="w-full h-auto rounded-2xl shadow-lg"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Scroll Triggers */}
      <div className="relative">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            ref={(el) => {
              triggerRefs.current[index] = el;
            }}
            className="h-screen flex items-center justify-center"
          >
            <div className="text-center opacity-0">
              <div className="text-5xl font-semibold text-gray-400 mb-4">
                {index + 1}
              </div>
              <div className="text-xl text-gray-500">{slide.title}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
