import React from "react";
import { motion } from "framer-motion";

// Updated trusted organizations with different categories
const trustedOrganizations = {
  companies: [
    { name: "Meta", logoPath: "/logos/companies/meta.svg" },
    { name: "Amazon", logoPath: "/logos/companies/amazon.svg" },
    { name: "Palantir", logoPath: "/logos/companies/palantir.svg" },
    { name: "Roblox", logoPath: "/logos/companies/roblox.svg" },
  ],
  schools: [
    { name: "UC Berkeley", logoPath: "/logos/colleges/berkeley.svg" },
    {
      name: "Carnegie Mellon University",
      logoPath: "/logos/colleges/cmu.svg",
    },
    {
      name: "Massachusetts Institute of Technology",
      logoPath: "/logos/colleges/mit.svg",
    },
    { name: "Rutgers University", logoPath: "/logos/colleges/rutgers.svg" },
  ],
};

const TrustedByOrganizations = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
      className="w-full"
    >
      <div className="flex flex-col space-y-6">
        {/* Companies */}
        <div className="flex flex-col">
          <p className="text-sm text-gray-500 mb-2">Trusted by interns</p>
          <div className="flex flex-wrap gap-8">
            {trustedOrganizations.companies.map((company, index) => (
              <motion.div
                key={index}
                whileHover={{ scale: 1.05 }}
                className="h-10 w-20 flex items-center justify-center"
              >
                <img
                  src={company.logoPath}
                  alt={company.name}
                  className="h-full object-contain grayscale hover:grayscale-0 transition-all duration-300"
                />
              </motion.div>
            ))}
          </div>
        </div>

        {/* Schools */}
        <div className="flex flex-col">
          <p className="text-sm text-gray-500 mb-2">and students at</p>
          <div className="flex flex-wrap gap-8">
            {trustedOrganizations.schools.map((school, index) => (
              <motion.div
                key={index}
                whileHover={{ scale: 1.05 }}
                className="h-10 w-20 flex items-center justify-center"
              >
                <img
                  src={school.logoPath}
                  alt={school.name}
                  className="h-full object-contain grayscale hover:grayscale-0 transition-all duration-300"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default TrustedByOrganizations;
