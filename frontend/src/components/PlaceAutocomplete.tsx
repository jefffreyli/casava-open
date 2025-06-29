"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { debounce } from "lodash";

interface PlaceAutocompleteProps {
  onPlaceSelect: (place: google.maps.places.PlaceResult | null) => void;
  initialValue?: string;
  // Optional prop to specify allowed cities
  allowedCities?: string[];
}

// Default list of allowed cities
const DEFAULT_ALLOWED_CITIES = ["Seattle", "New York", "San Francisco"];

export const PlaceAutocomplete = ({
  onPlaceSelect,
  initialValue = "",
  allowedCities = DEFAULT_ALLOWED_CITIES,
}: PlaceAutocompleteProps) => {
  const [predictions, setPredictions] = useState<
    google.maps.places.AutocompletePrediction[]
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [inputValue, setInputValue] = useState(initialValue);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const places = useMapsLibrary("places");
  const [placesService, setPlacesService] =
    useState<google.maps.places.PlacesService | null>(null);
  const [autocompleteService, setAutocompleteService] =
    useState<google.maps.places.AutocompleteService | null>(null);

  // Create a custom style for our custom dropdown
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      .custom-autocomplete-dropdown {
        position: absolute;
        width: 100%;
        max-height: 300px;
        overflow-y: auto;
        margin-top: 0.5rem;
        border-radius: 1rem;
        border: 1px solid rgb(229 231 235);
        background-color: rgb(249 250 251);
        z-index: 1000;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      }
      .suggestion-item {
        padding: 0.75rem 1rem;
        font-size: 0.875rem;
        color: rgb(55 65 81);
        transition: background-color 0.15s ease;
        border-bottom: 1px solid rgb(229 231 235);
        cursor: pointer;
      }
      .suggestion-item:last-child {
        border-bottom: none;
      }
      .suggestion-item:hover {
        background-color: rgb(243 244 246);
      }
      .highlighted-text {
        font-weight: 500;
        color: rgb(17 24 39);
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Initialize services
  useEffect(() => {
    if (!places) return;

    // Create autocomplete service
    setAutocompleteService(new places.AutocompleteService());

    // Create places service (for getting details when a user selects a place)
    const mapDiv = document.createElement("div");
    setPlacesService(new places.PlacesService(mapDiv));

    // Add click outside listener to close dropdown
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [places]);

  // Fetch predictions when input changes
  const fetchPredictions = debounce(async (input: string) => {
    if (!autocompleteService || input.trim().length < 2) {
      setPredictions([]);
      setShowSuggestions(false);
      return;
    }

    try {
      const response = await autocompleteService.getPlacePredictions({
        input,
        types: ["(cities)"],
        componentRestrictions: { country: "us" },
      });

      // Filter predictions to only include allowed cities
      const filteredPredictions = response.predictions.filter((prediction) => {
        const mainText = prediction.structured_formatting?.main_text || "";
        return allowedCities.some((city) => {
          // Use exact matching instead of includes
          return mainText.toLowerCase() === city.toLowerCase();
        });
      });

      setPredictions(filteredPredictions);
      setShowSuggestions(filteredPredictions.length > 0);
    } catch (error) {
      console.error("Error fetching predictions:", error);
      setPredictions([]);
      setShowSuggestions(false);
    }
  }, 300);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    fetchPredictions(value);
  };

  // Handle selection of a place from our custom dropdown
  const handlePlaceSelect = (
    prediction: google.maps.places.AutocompletePrediction
  ) => {
    if (!placesService) return;

    placesService.getDetails(
      {
        placeId: prediction.place_id,
        fields: ["name", "geometry", "formatted_address"],
      },
      (place, status) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && place) {
          setInputValue(place.formatted_address || place.name || "");
          onPlaceSelect(place);
        } else {
          console.error("Error fetching place details:", status);
          onPlaceSelect(null);
        }
        setShowSuggestions(false);
      }
    );
  };

  return (
    <div className="autocomplete-container relative">
      <input
        ref={inputRef}
        value={inputValue}
        onChange={handleInputChange}
        onFocus={() =>
          inputValue.trim() &&
          setPredictions.length > 0 &&
          setShowSuggestions(true)
        }
        className="h-11 w-full rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200 px-4 focus:outline-none focus:ring-2 focus:ring-orange-500"
        placeholder={`e.g., ${allowedCities.slice(0, 3).join(", ")}`}
        aria-label="Search for a city"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-owns="autocomplete-listbox"
        aria-controls="autocomplete-listbox"
        aria-expanded={showSuggestions ? "true" : "false"}
      />

      {/* Custom autocomplete dropdown */}
      {showSuggestions && (
        <div className="custom-autocomplete-dropdown" ref={dropdownRef}>
          {predictions.map((prediction) => {
            const mainText = prediction.structured_formatting?.main_text || "";
            const secondaryText =
              prediction.structured_formatting?.secondary_text || "";

            return (
              <div
                key={prediction.place_id}
                className="suggestion-item"
                onClick={() => handlePlaceSelect(prediction)}
              >
                <span className="highlighted-text">{mainText}</span>
                {secondaryText && <span>, {secondaryText}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
