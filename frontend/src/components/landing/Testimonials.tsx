import { Users } from "@phosphor-icons/react/dist/ssr/Users";
import React, { useRef } from "react";
import { motion, useAnimation } from "framer-motion";

// Testimonials data
const testimonials = [
  {
    id: 1,
    name: "Keith Williams",
    title: "Head of Engineering, Cal.com",
    avatar: "/api/placeholder/40/40",
    content:
      "Casava's approach to localization - they just build features, and translations happen automatically in 30 languages.",
  },
  {
    id: 2,
    name: "Ramon Sanchez",
    title: "Co-founder, EvryThink",
    avatar: "/api/placeholder/40/40",
    content:
      "With Casava, our complex fintech app is available to everyone, and we didn't need a massive team or budget to make it happen.",
  },
  {
    id: 3,
    name: "Iullia Shnai",
    title: "Founder, Papermark",
    avatar: "/api/placeholder/40/40",
    content:
      "With Casava, we translated 80 files instantly, and now our docs are automatically available in multiple languages.",
  },
  {
    id: 4,
    name: "Sebastiaan van Leeuwen",
    title: "Product Manager, Truely",
    avatar: "/api/placeholder/40/40",
    content:
      "With Casava, Dutch reads naturally, Russian fits our UI perfectly, and our brand voice stays consistent.",
  },
  {
    id: 5,
    name: "Pete Koomen",
    title: "Group Partner, Y Combinator",
    avatar: "/api/placeholder/40/40",
    content:
      "Casava's approach reminds me of how Stripe revolutionized payments – making a complex process invisible to developers.",
  },
  {
    id: 6,
    name: "Alex Chen",
    title: "Co-founder, Jarvi",
    avatar: "/api/placeholder/40/40",
    content:
      "Before Casava, we couldn't serve our Spanish and Brazilian markets effectively. Now it's seamless.",
  },
];

// Duplicate testimonials for seamless infinite scroll
const scrollingTestimonials = [...testimonials, ...testimonials];

const CARD_WIDTH = 340; // px (min-w-[320px] + gap)
const GAP = 24; // px (gap-6)
const TOTAL_WIDTH = scrollingTestimonials.length * (CARD_WIDTH + GAP);
const ANIMATION_DURATION = 40; // seconds

const Testimonials = () => {
  const controls = useAnimation();
  const containerRef = useRef<HTMLDivElement>(null);

  // Pause animation on hover/focus
  const handlePause = () => controls.stop();
  const handlePlay = () => {
    controls.start({
      x: [0, -TOTAL_WIDTH / 2],
      transition: {
        x: {
          repeat: Infinity,
          repeatType: "loop",
          duration: ANIMATION_DURATION,
          ease: "linear",
        },
      },
    });
  };

  React.useEffect(() => {
    handlePlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="w-full bg-white py-16 flex justify-center border-t border-gray-200/50">
      <div className="max-w-5xl w-full flex flex-col items-center px-4">
        {/* Top Area */}
        <button
          className="flex items-center gap-2 px-3 py-1 mb-4 rounded-full bg-white border border-gray-200 text-xs font-medium shadow-sm hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-300"
          aria-label="What residents say"
          tabIndex={0}
        >
          <Users className="w-4 h-4" />
          What residents say
        </button>
        <h2 className="text-3xl md:text-4xl font-bold text-center mb-3 text-gray-800">
          Loved by interns
        </h2>
        <p className="text-center text-gray-500 mb-8 max-w-2xl">
          Join thousands of people who trust Casava for saving them time.
        </p>
        {/* Horizontal Auto-Scroll Area */}
        <div
          className="w-full overflow-x-hidden pb-4"
          tabIndex={0}
          aria-label="Testimonials carousel"
          role="region"
        >
          <motion.div
            className="flex gap-6 md:gap-8 w-max px-1 md:px-4"
            ref={containerRef}
            animate={controls}
            initial={{ x: 0 }}
            onMouseEnter={handlePause}
            onMouseLeave={handlePlay}
            onFocus={handlePause}
            onBlur={handlePlay}
            style={{ cursor: "grab" }}
          >
            {scrollingTestimonials.map((testimonial, idx) => (
              <div
                key={idx + "-" + testimonial.id}
                className="bg-gray-50 border border-gray-200 rounded-xl p-6 min-w-[320px] max-w-xs flex-shrink-0 flex flex-col justify-between hover:bg-gray-100 hover:border-primary/20 transition-colors cursor-pointer snap-center focus:outline-none focus:ring-2 focus:ring-primary"
                tabIndex={0}
                aria-label={`Testimonial from ${testimonial.name}`}
              >
                <p className="text-gray-700 mb-4 leading-relaxed">
                  {testimonial.content}
                </p>
                <div className="flex items-center space-x-3 mt-auto">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-sm font-medium text-primary">
                      {testimonial.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">
                      {testimonial.name}
                    </div>
                    <div className="text-sm text-gray-600">
                      {testimonial.title}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
