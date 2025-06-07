import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import Image from "next/image";

// Updated trusted organizations with different categories
const trustedOrganizations = {
  companies: [
    { name: "Meta", icon: "bi:meta", type: "icon" },
    { name: "Amazon", icon: "bi:amazon", type: "icon" },
    { name: "Palantir", icon: "simple-icons:palantir", type: "icon" },
    { name: "Roblox", icon: "simple-icons:roblox", type: "icon" },
    { name: "Goldman Sachs", icon: "simple-icons:goldmansachs", type: "icon" },
  ],
  schools: [
    {
      name: "UC Berkeley",
      icon: "/logos/colleges/berkeley.svg",
      type: "image",
    },
    { name: "Carnegie Mellon", icon: "/logos/colleges/cmu.svg", type: "image" },
    { name: "MIT", icon: "/logos/colleges/mit.svg", type: "image" },
    { name: "Rutgers", icon: "/logos/colleges/rutgers.svg", type: "image" },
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
            <div className="flex flex-wrap mt-2">
              {trustedOrganizations.companies.map((company, index) => (
                <div
                  key={index}
                  className="h-6 w-12 flex items-center justify-center"
                >
                  <Icon
                    icon={company.icon}
                    className="h-full w-full text-gray-600"
                  />
                </div>
              ))}
              <span className="text-xs text-gray-400 font-medium ml-1">+6</span>
            </div>
          </div>
        </div>

        {/* <div className="flex flex-col">
          <p className="text-xs text-gray-500 mb-1">and students from</p>
          <div className="flex items-center">
            <div className="flex flex-wrap gap-3">
              {trustedOrganizations.schools.map((school, index) => (
                <div
                  key={index}
                  className="h-6 w-12 flex items-center justify-center"
                >
                  <Image
                    src={school.icon}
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
        </div> */}
      </div>
    </motion.div>
  );
};

export default TrustedByOrganizations;
