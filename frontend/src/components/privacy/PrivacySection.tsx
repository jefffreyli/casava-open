"use client";

interface PrivacySectionProps {
  title: string;
  children: React.ReactNode;
}

export const PrivacySection: React.FC<PrivacySectionProps> = ({
  title,
  children,
}) => {
  return (
    <section className="mb-8">
      <h2 className="text-2xl font-semibold text-gray-900 mb-4">{title}</h2>
      <div className="text-gray-700 leading-relaxed space-y-4">{children}</div>
    </section>
  );
};
