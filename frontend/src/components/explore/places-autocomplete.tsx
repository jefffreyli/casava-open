"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMapsLibrary, useMap } from "@vis.gl/react-google-maps";

interface PlaceAutocompleteProps {
  onPlaceSelect: (place: google.maps.places.PlaceResult | null) => void;
  initialValue?: string;
}

export const PlaceAutocomplete = ({
  onPlaceSelect,
  initialValue = "",
}: PlaceAutocompleteProps) => {
  const [placeAutocomplete, setPlaceAutocomplete] =
    useState<google.maps.places.Autocomplete | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const places = useMapsLibrary("places");

  useEffect(() => {
    if (!places || !inputRef.current) return;

    // Add custom styles for the autocomplete dropdown
    const style = document.createElement("style");
    style.textContent = `
      .pac-container {
        border-radius: 1rem !important;
        margin-top: 0.5rem !important;
        border: 1px solid rgb(229 231 235) !important;
        background-color: rgb(249 250 251) !important;
        font-family: var(--font-sans) !important;
        overflow: hidden !important;
        box-shadow: none !important;
        -webkit-box-shadow: none !important;
        -moz-box-shadow: none !important;
      }
      .pac-item {
        padding: 0.75rem 1rem !important;
        border: none !important;
        font-size: 0.875rem !important;
        color: rgb(55 65 81) !important;
        transition: background-color 0.15s ease !important;
        border-bottom: 1px solid rgb(229 231 235) !important;
      }
      .pac-item:last-child {
        border-bottom: none !important;
      }
      .pac-item:hover {
        background-color: rgb(243 244 246) !important;
      }
      .pac-item-query {
        font-size: 0.875rem !important;
        color: rgb(17 24 39) !important;
      }
      .pac-icon {
        display: none !important;
      }
      .pac-matched {
        font-weight: 500 !important;
        color: rgb(17 24 39) !important;
      }
      .pac-logo:after {
        display: none !important;
      }
      .pac-container:after {
        display: none !important;
      }
    `;
    document.head.appendChild(style);

    const autocomplete = new places.Autocomplete(inputRef.current, {
      types: ["(cities)"],
      fields: ["formatted_address", "geometry", "name"],
      componentRestrictions: { country: "us" },
    });

    // Customize the autocomplete options
    autocomplete.setOptions({
      types: ["(cities)"],
      fields: ["formatted_address", "geometry", "name"],
      componentRestrictions: { country: "us" },
    });

    setPlaceAutocomplete(autocomplete);

    const placeChangedListener = autocomplete.addListener(
      "place_changed",
      () => {
        onPlaceSelect(autocomplete.getPlace());
      }
    );

    return () => {
      placeChangedListener.remove();
      document.head.removeChild(style);
    };
  }, [places, onPlaceSelect]);

  return (
    <div className="autocomplete-container relative">
      <input
        ref={inputRef}
        defaultValue={initialValue}
        className="h-11 w-full rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200 px-4 focus:outline-none focus:ring-2 focus:ring-orange-500"
        placeholder="e.g., Seattle, NYC, Austin"
        aria-label="Search for a city"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded="false"
      />
    </div>
  );
};
