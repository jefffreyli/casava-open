import React from "react";
import Image from "next/image";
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
    { name: "Carnegie Mellon", logoPath: "/logos/colleges/cmu.svg" },
    { name: "MIT", logoPath: "/logos/colleges/mit.svg" },
    { name: "Rutgers", logoPath: "/logos/colleges/rutgers.svg" },
  ],
};

const TrustedByOrganizations = () => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.9 }}
      transition={{ duration: 0.5 }}
      className="w-full"
    >
      <div className="flex flex-col space-y-3">
        {/* Companies */}
        <div className="flex flex-col">
          <p className="text-xs text-gray-500 mb-1">Trusted by interns at</p>
          <div className="flex items-center">
            <div className="flex flex-wrap gap-3">
              {trustedOrganizations.companies.map((company, index) => (
                <div
                  key={index}
                  className="h-6 w-12 flex items-center justify-center"
                >
                  <Image
                    src={company.logoPath}
                    alt={company.name}
                    width={48}
                    height={24}
                    className="h-full object-contain grayscale opacity-70"
                  />
                </div>
              ))}
              <span className="text-xs text-gray-400 font-medium ml-1">+6</span>
            </div>
          </div>
        </div>

        {/* Schools */}
        <div className="flex flex-col">
          <p className="text-xs text-gray-500 mb-1">and students from</p>
          <div className="flex items-center">
            <div className="flex flex-wrap gap-3">
              {trustedOrganizations.schools.map((school, index) => (
                <div
                  key={index}
                  className="h-6 w-12 flex items-center justify-center"
                >
                  <Image
                    src={school.logoPath}
                    alt={school.name}
                    width={48}
                    height={24}
                    className="h-full object-contain grayscale opacity-70"
                  />
                </div>
              ))}
              <span className="text-xs text-gray-400 font-medium ml-1">
                +15
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default TrustedByOrganizations;
