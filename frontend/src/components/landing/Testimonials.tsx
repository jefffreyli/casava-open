import React from "react";

// Data
const testimonials = [
  {
    id: 1,
    name: "Sarah Chen",
    title: "Software Engineering Intern, Meta",
    avatar: "/api/placeholder/40/40",
    content:
      "Found the perfect sublet for my summer internship in just 2 days! Casava's ranking system helped me avoid overpriced scams and find a great deal.",
  },
  {
    id: 2,
    name: "Marcus Johnson",
    title: "Graduate Student, UC Berkeley",
    avatar: "/api/placeholder/40/40",
    content:
      "Used to spend hours scrolling through Facebook groups and Craigslist. Casava saved me so much time by showing me only the best options first.",
  },
  {
    id: 3,
    name: "Emily Rodriguez",
    title: "Consulting Intern, McKinsey",
    avatar: "/api/placeholder/40/40",
    content:
      "The deal scoring was spot on - got a beautiful 1BR in Manhattan for $200 less than I budgeted. Casava knew what I needed before I did.",
  },
  {
    id: 4,
    name: "David Park",
    title: "Product Designer, Airbnb",
    avatar: "/api/placeholder/40/40",
    content:
      "Moving to SF was stressful until I found Casava. Clean interface, legitimate listings, and I actually got responses from landlords!",
  },
  {
    id: 5,
    name: "Priya Patel",
    title: "Research Intern, Stanford",
    avatar: "/api/placeholder/40/40",
    content:
      "As an international student, finding housing was overwhelming. Casava's verification gave me confidence I wasn't getting scammed.",
  },
  {
    id: 6,
    name: "Alex Thompson",
    title: "Finance Intern, Goldman Sachs",
    avatar: "/api/placeholder/40/40",
    content:
      "Casava's instant notifications meant I was first to message on the best listings. Secured my NYC apartment within a week of searching.",
  },
];

// Triple testimonials for infinite scroll
const scrollingTestimonials = [
  ...testimonials,
  ...testimonials,
  ...testimonials,
];

const Testimonials = () => {
  return (
    <section className="w-full bg-white py-32 flex justify-center overflow-hidden">
      <div className="max-w-7xl w-full flex flex-col items-center px-4">
        <h2 className="text-4xl md:text-5xl font-semibold text-center mb-3 text-gray-800">
          Don&apos;t just take our word for it.
        </h2>
        <p className="text-center text-gray-500 mb-16 max-w-2xl">
          Join hundreds of students and interns who&apos;ve found their sublet
          with Casava.
        </p>

        <div className="w-full overflow-hidden">
          <div
            className="flex gap-8 animate-scroll"
            style={{
              width: `${scrollingTestimonials.length * 384}px`,
            }}
          >
            {scrollingTestimonials.map((testimonial, idx) => (
              <div
                key={idx + "-" + testimonial.id}
                className="bg-white border border-gray-200 rounded-xl p-8 w-[360px] max-w-[360px] flex-shrink-0 flex flex-col justify-between hover:bg-gray-50 hover:border-primary-light transition-colors cursor-pointer shadow-sm"
                tabIndex={0}
                aria-label={`Testimonial from ${testimonial.name}`}
              >
                <p className="text-gray-700 mb-6 leading-relaxed text-lg">
                  &quot;{testimonial.content}&quot;
                </p>
                <div className="flex items-center space-x-3 mt-auto">
                  <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                    <span className="text-sm font-medium text-primary">
                      {testimonial.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 text-sm">
                      {testimonial.name}
                    </div>
                    <div className="text-sm text-gray-600">
                      {testimonial.title}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-${testimonials.length * 384}px);
          }
        }

        .animate-scroll {
          animation: scroll 40s linear infinite;
        }

        .animate-scroll:hover {
          animation-play-state: paused;
        }
      `}</style>
    </section>
  );
};

export default Testimonials;
