export function FeaturesSection() {
  const features = [
    {
      title: 'Quick & Easy',
      description: 'Find and list subleases in minutes',
    },
    {
      title: 'Verified Listings',
      description: 'Every listing is verified for your safety',
    },
    {
      title: 'Flexible Terms',
      description: 'Find the perfect length for your stay',
    },
  ];

  return (
    <div className="bg-primary-light/10 px-4 py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 md:grid-cols-3">
          {features.map((feature, index) => (
            <div key={index} className="rounded-2xl bg-white p-8 shadow-sm">
              <h3 className="mb-4 text-2xl font-bold text-primary">
                {feature.title}
              </h3>
              <p className="text-lg text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
} 