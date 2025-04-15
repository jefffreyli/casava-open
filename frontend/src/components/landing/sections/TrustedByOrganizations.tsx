import React from "react";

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
  medicalFacilities: [
    { name: "Mayo Clinic", badge: "MC" },
    { name: "Cleveland Clinic", badge: "CC" },
    { name: "Johns Hopkins Hospital", badge: "JHH" },
    { name: "Massachusetts General Hospital", badge: "MGH" },
    { name: "NYU Langone Health", badge: "NYU" },
  ],
};

const TrustedByOrganizations = () => {
  return (
    <div className="">
      {/* Trusted by organizations section */}
      <div className="flex flex-col items-center">
        <div className="flex space-x-20">
          {/* Companies */}
          <div className="flex flex-col items-center">
            <p className="text-xs text-gray-400 mb-2 text-center">
              Trusted by interns
            </p>
            <div className="flex flex-wrap">
              {trustedOrganizations.companies.map((company, index) => (
                <div
                  key={index}
                  className="h-10 w-20 flex items-center justify-center"
                >
                  <img
                    src={company.logoPath}
                    alt={company.name}
                    className="h-full object-contain"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Schools */}
          <div className="flex flex-col items-center">
            <p className="text-xs text-gray-400 mb-2 text-center">
              and students at
            </p>
            <div className="flex flex-wrap">
              {trustedOrganizations.schools.map((school, index) => (
                <div
                  key={index}
                  className="h-10 w-20 flex items-center justify-center"
                >
                  <img
                    src={school.logoPath}
                    alt={school.name}
                    className="h-full object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrustedByOrganizations;
