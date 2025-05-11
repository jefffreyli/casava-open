import React from "react";

export interface RoomsAndBedsFilterProps {
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  onChange: (
    type: "bedrooms" | "beds" | "bathrooms",
    value: number | undefined
  ) => void;
}

const roomTypes = [
  { key: "bedrooms", label: "Bedrooms" },
  { key: "beds", label: "Beds" },
  { key: "bathrooms", label: "Bathrooms" },
] as const;

export const RoomsAndBedsFilter: React.FC<RoomsAndBedsFilterProps> = ({
  bedrooms,
  beds,
  bathrooms,
  onChange,
}) => {
  const values = { bedrooms, beds, bathrooms };

  const handleDecrement = (type: "bedrooms" | "beds" | "bathrooms") => {
    const current = values[type] ?? 0;
    if (current <= 0) {
      onChange(type, undefined);
      return;
    }
    onChange(type, current - 1 === 0 ? undefined : current - 1);
  };

  const handleIncrement = (type: "bedrooms" | "beds" | "bathrooms") => {
    const current = values[type] ?? 0;
    onChange(type, current + 1);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    cb: () => void
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cb();
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-medium">Rooms and beds</h2>
      {roomTypes.map(({ key, label }) => (
        <div key={key} className="flex items-center justify-between">
          <span className="text-base text-sm">{label}</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label={`Decrease ${label}`}
              tabIndex={0}
              className={`w-10 h-10 rounded-full border flex items-center justify-center text-sm text-gray-400 bg-white focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-40 disabled:cursor-not-allowed`}
              onClick={() => handleDecrement(key)}
              onKeyDown={(e) => handleKeyDown(e, () => handleDecrement(key))}
              disabled={!values[key] || values[key] <= 0}
            >
              &minus;
            </button>
            <span className="w-8 text-center select-none text-sm text-gray-700">
              {values[key] && values[key]! > 0 ? values[key] : "Any"}
            </span>
            <button
              type="button"
              aria-label={`Increase ${label}`}
              tabIndex={0}
              className="w-10 h-10 rounded-full border flex items-center justify-center text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-primary"
              onClick={() => handleIncrement(key)}
              onKeyDown={(e) => handleKeyDown(e, () => handleIncrement(key))}
            >
              +
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default RoomsAndBedsFilter;
