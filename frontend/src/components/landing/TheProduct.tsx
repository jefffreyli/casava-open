import React from "react";
import { motion } from "framer-motion";

const TheProduct = () => {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 h-[75vh]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        viewport={{ once: true }}
        className="text-center"
      >
        <p className="text-2xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
          Casava simplifies sublet searching by aggregating listings from
          platforms like Facebook and Craigslist into one easy-to-use platform.
          Powered by web scraping and NLP, we make finding your next sublet
          quick and painless — what used to take hours now takes minutes.
        </p>
      </motion.div>
    </div>
  );
};

export default TheProduct;
