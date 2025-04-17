import React from "react";
import { motion } from "framer-motion";

const testimonials = [
  {
    quote:
      "I spent hours and hours contacting different leases online, mainly through Zillow, Apartments.com or Facebook Marketplace. There were so many leases that were fake or fell through. The fake leases were super frustrating and a huge waste of time. Or leases that were real but out of date/not updated.",
    author: "Jenny K.",
    role: "Software Engineering Intern",
  },
  {
    quote:
      "Finding a sublet was like a full-time job. I had to keep track of 15 different tabs, each with different listings. Half of them were already taken but still listed. It was exhausting.",
    author: "Michael R.",
    role: "Product Management Intern",
  },
  {
    quote:
      "The worst part was having to cross-reference everything. A listing would look great but then I'd find out it was a scam after doing some digging. I wasted so much time on fake listings.",
    author: "Sarah L.",
    role: "Data Science Intern",
  },
  {
    quote:
      "I had to join like 20 different Facebook groups just to find potential listings. And then half the posts were from months ago but still showing up. Super inefficient.",
    author: "David W.",
    role: "MBA Summer Associate",
  },
];

const ProblemTestimonials = () => {
  return (
    <div className="w-full py-16">
      <div className="max-w-7xl mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Real Stories from Sublet Seekers
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Hear from others who've experienced the challenges of finding
            temporary housing
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="relative"
            >
              <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300">
                <div className="absolute -left-3 -top-3">
                  <span className="text-primary text-7xl font-serif">"</span>
                </div>
                <div className="relative">
                  <p className="text-gray-700 text-lg leading-relaxed mb-6 pl-6">
                    {testimonial.quote}
                  </p>
                  <div className="flex items-center">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-primary font-semibold">
                        {testimonial.author[0]}
                      </span>
                    </div>
                    <div className="ml-4">
                      <p className="font-semibold text-gray-900">
                        {testimonial.author}
                      </p>
                      <p className="text-sm text-gray-500">
                        {testimonial.role}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProblemTestimonials;
