import React from "react";
import { motion } from "framer-motion";
import SectionHeading from "./SectionHeading";

const TheProblem = () => {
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
      >
        <SectionHeading
          title="Finding a sublet is like having an extra class"
          description="The sublet search process is completely decentralized, forcing you to piece together information from multiple sources"
        />

        {/* Problems Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {problems.map((problem, index) => (
            <motion.div
              key={index}
              whileHover={{ translateY: -5 }}
              className="bg-white rounded-md p-6 border border-gray-200"
            >
              <div className="text-4xl font-bold text-primary mb-3">
                {problem.stat}
              </div>
              <h3 className="text-xl font-semibold mb-2">{problem.title}</h3>
              <p className="text-gray-600">{problem.description}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default TheProblem;