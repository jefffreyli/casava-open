import React from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import CurrentSolutions from "./CurrentSolutions";

const TheProblem = () => {
  const existingSolutions = [
    {
      logo: "/airbnb-logo.png",
      name: "Airbnb",
      limitation:
        "Typically used for vacation stays, AirBnB focuses on very short-term housing",
    },
    {
      logo: "/zillow-logo.png",
      name: "Zillow",
      limitation: "Focused on long-term leases and home buying",
    },
    {
      logo: "/facebook-marketplace-logo.png",
      name: "Facebook Marketplace",
      limitation: "Scams are prominent and posts aren't all in the same format",
    },
  ];

  const problems = [
    {
      title: "Fragmented Search",
      description:
        "Students have to search across multiple platforms with no unified view",
      stat: "5+ platforms",
    },
    {
      title: "Inconsistent Formats",
      description:
        "Every platform has different listing formats, making comparison difficult",
      stat: "No standard",
    },
    {
      title: "Time Drain",
      description:
        "Hours spent jumping between tabs and platforms to find the right sublet",
      stat: "15+ hours",
    },
    {
      title: "Safety Concerns",
      description:
        "No reliable way to verify legitimacy of listings across platforms",
      stat: "High risk",
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        viewport={{ once: true }}
        className="text-center"
      >
        <h2 className="text-3xl font-bold text-gray-900 mb-6">
          Finding a sublet is like having another class
        </h2>
        <p className="text-xl text-gray-600 mb-12 max-w-3xl mx-auto">
          The sublet search process is completely decentralized, forcing you to
          piece together information from multiple sources
        </p>

        {/* Problems Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {problems.map((problem, index) => (
            <motion.div
              key={index}
              whileHover={{ scale: 1.02 }}
              className="bg-gray-50 p-6 rounded-xl"
            >
              <div className="text-4xl font-bold text-primary mb-4">
                {problem.stat}
              </div>
              <h3 className="text-xl font-semibold mb-3">{problem.title}</h3>
              <p className="text-gray-600">{problem.description}</p>
            </motion.div>
          ))}
        </div>

        
      </motion.div>
    </div>
  );
};

export default TheProblem;
