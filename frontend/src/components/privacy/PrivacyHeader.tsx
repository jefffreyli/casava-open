"use client";

interface PrivacyHeaderProps {
  lastUpdated: string;
}

export const PrivacyHeader: React.FC<PrivacyHeaderProps> = ({
  lastUpdated,
}) => {
  return (
    <div className="text-center mb-12">
      <h1 className="text-4xl font-semibold text-gray-900 mb-4">Privacy Policy</h1>
      <p className="text-lg text-gray-600">Last updated: {lastUpdated}</p>
    </div>
  );
};
