import React from "react";
import { motion } from "framer-motion";
import SectionHeading from "./SectionHeading";

const TheProduct = () => {
  const features = [
    {
      title: "Unified Search",
      description: "All listings from multiple platforms in one place"
    },
    {
      title: "Real-time Verification",
      description: "Every listing is verified to be active and legitimate"
    },
    {
      title: "Standardized Format",
      description: "Compare listings with consistent information layout"
    },
    {
      title: "Smart Filters",
      description: "Find exactly what you need with powerful filtering options"
    }
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4">
      <SectionHeading
        title="A better way to find sublets"
        description="Casava simplifies the entire process"
      />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        viewport={{ once: true }}
        className="mb-12"
      >
        <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed text-center">
          Casava simplifies sublet searching by aggregating listings from
          platforms like Facebook and Craigslist into one easy-to-use platform.
          Powered by web scraping and NLP, we make finding your next sublet
          quick and painless — what used to take hours now takes minutes.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {features.map((feature, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            viewport={{ once: true }}
            className="bg-white rounded-md p-6 border border-gray-200"
          >
            <h3 className="text-xl font-semibold mb-2 text-primary">{feature.title}</h3>
            <p className="text-gray-600">{feature.description}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default TheProduct;