import React from "react";
import { motion } from "framer-motion";

const platforms = [
  {
    name: "Facebook Marketplace",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.477 2 2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.879V14.89h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.989C18.343 21.129 22 16.99 22 12c0-5.523-4.477-10-10-10z" />
      </svg>
    ),
    issues: [
      "Outdated listings",
      "Scam posts",
      "Multiple groups to join",
      "No verification",
    ],
  },
  {
    name: "Zillow",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1.75L5.75 12.25L12 22.75L18.25 12.25L12 1.75ZM12 4.25L16.25 12.25L12 20.25L7.75 12.25L12 4.25Z" />
      </svg>
    ),
    issues: [
      "Limited sublet options",
      "Complex application process",
      "High fees",
      "No short-term focus",
    ],
  },
  {
    name: "Airbnb",
    icon: (
      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.5c-.7 1-1.5 2-2.2 3-.7 1-1.3 1.9-1.9 2.9-.6 1-1.1 2-1.5 3-.4 1-.7 2-.7 3 0 1.6.6 2.9 1.7 4 1.1 1.1 2.4 1.6 4 1.6 1.6 0 2.9-.6 4-1.6 1.1-1.1 1.7-2.4 1.7-4 0-1-.2-2-.7-3-.4-1-.9-2-1.5-3-.6-1-1.2-1.9-1.9-2.9-.7-1-1.5-2-2.2-3zm0 16.5c-1.1 0-2-.4-2.7-1.1-.7-.7-1.1-1.6-1.1-2.7 0-.7.2-1.4.5-2.1.3-.7.7-1.4 1.2-2.1.5-.7 1-1.4 1.5-2.1.5-.7 1-1.4 1.5-2.1.5.7 1 1.4 1.5 2.1.5.7 1 1.4 1.5 2.1.5.7.9 1.4 1.2 2.1.3.7.5 1.4.5 2.1 0 1.1-.4 2-1.1 2.7-.7.7-1.6 1.1-2.7 1.1z" />
      </svg>
    ),
    issues: [
      "Vacation focus",
      "High daily rates",
      "Tourism-oriented",
      "Not sublet friendly",
    ],
  },
];

const CurrentSolutions = () => {
  return (
    <div className="w-full">
      <div className="max-w-7xl mx-auto px-4">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          viewport={{ once: true }}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {platforms.map((platform, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300"
              >
                <div className="flex items-center mb-6">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    {platform.icon}
                  </div>
                  <h4 className="ml-4 text-xl font-semibold text-gray-900">
                    {platform.name}
                  </h4>
                </div>
                <ul className="space-y-3">
                  {platform.issues.map((issue, i) => (
                    <li key={i} className="flex items-center text-gray-600">
                      <svg
                        className="w-5 h-5 mr-3 text-red-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                      {issue}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default CurrentSolutions;
