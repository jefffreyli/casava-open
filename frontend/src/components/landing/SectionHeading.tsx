import { motion } from "framer-motion";
import React from "react";

interface SectionHeadingProps {
  title: string;
  description: string;
}

const SectionHeading = ({ title, description }: SectionHeadingProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
      className="text-center mb-16"
    >
      <h2 className="text-4xl font-bold text-gray-900 mb-4">{title}</h2>
      <p className="text-xl text-gray-600 max-w-3xl mx-auto">{description}</p>
    </motion.div>
  );
};

export default SectionHeading;
