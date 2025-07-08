"use client";

import React, { useState, useEffect } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { motion } from "framer-motion";

interface CityButtonSelectorProps {
  onPlaceSelect: (place: google.maps.places.PlaceResult | null) => void;
  selectedCity?: string;
}

interface CityData {
  name: string;
  displayName: string;
  searchQuery: string;
  imageUrl: string;
}

const CITIES: CityData[] = [
  {
    name: "seattle",
    displayName: "Seattle",
    searchQuery: "Seattle, WA, USA",
    imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=300&fit=crop&q=80"
  },
  {
    name: "new-york",
    displayName: "New York",
    searchQuery: "New York, NY, USA",
    imageUrl: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&h=300&fit=crop&q=80"
  },
  {
    name: "san-francisco",
    displayName: "San Francisco",
    searchQuery: "San Francisco, CA, USA",
    imageUrl: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=600&h=300&fit=crop&q=80"
  }
];

export const CityButtonSelector: React.FC<CityButtonSelectorProps> = ({
  onPlaceSelect,
  selectedCity
}) => {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const places = useMapsLibrary("places");
  const [placesService, setPlacesService] = useState<google.maps.places.PlacesService | null>(null);
  const [autocompleteService, setAutocompleteService] = useState<google.maps.places.AutocompleteService | null>(null);

  // Initialize Google Places services
  useEffect(() => {
    if (!places) return;

    const mapDiv = document.createElement("div");
    setPlacesService(new places.PlacesService(mapDiv));
    setAutocompleteService(new places.AutocompleteService());
  }, [places]);

  const handleCitySelect = async (city: CityData) => {
    if (!placesService || !autocompleteService) {
      console.error("Places service not initialized");
      return;
    }

    setIsLoading(city.name);

    try {
      // Use AutocompleteService to find the city
      const response = await autocompleteService.getPlacePredictions({
        input: city.searchQuery,
        types: ["(cities)"],
        componentRestrictions: { country: "us" }
      });

      if (response.predictions && response.predictions.length > 0) {
        const prediction = response.predictions[0];
        
        // Get detailed place information
        placesService.getDetails(
          {
            placeId: prediction.place_id,
            fields: ["name", "geometry", "formatted_address", "place_id"],
          },
          (detailedPlace, detailStatus) => {
            setIsLoading(null);
            
            if (detailStatus === google.maps.places.PlacesServiceStatus.OK && detailedPlace) {
              onPlaceSelect(detailedPlace);
            } else {
              console.error("Error fetching place details:", detailStatus);
              onPlaceSelect(null);
            }
          }
        );
      } else {
        setIsLoading(null);
        console.error("No predictions found for city:", city.searchQuery);
        onPlaceSelect(null);
      }
    } catch (error) {
      setIsLoading(null);
      console.error("Error selecting city:", error);
      onPlaceSelect(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {CITIES.slice(0, 2).map((city) => {
          const isSelected = selectedCity?.toLowerCase().includes(city.searchQuery.split(',')[0].toLowerCase());
          const isCurrentlyLoading = isLoading === city.name;
          
          return (
            <motion.div
              key={city.name}
              transition={{ duration: 0.2 }}
              onClick={() => handleCitySelect(city)}
              className={`
                relative overflow-hidden rounded-xl cursor-pointer
                h-20 w-full group
                transition-all duration-300 ease-in-out
                ${isSelected ? "border-[3px] border-blue-600" : ""}
                ${isCurrentlyLoading ? "opacity-70 pointer-events-none" : ""}
              `}
            >
              {/* Background Image */}
              <div 
                className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${city.imageUrl})` }}
              />
              
              {/* Overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/20" />
              
              {/* Content */}
              <div className="relative z-10 h-full flex items-center px-4">
                <h3 className="text-white text-lg font-semibold tracking-wide">
                  {city.displayName}
                </h3>
                
                {/* Loading Spinner */}
                {isCurrentlyLoading && (
                  <div className="flex items-center justify-center ml-auto">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Third card centered */}
      <div className="flex justify-center">
        <div className="w-1/2 px-1.5">
          {(() => {
            const city = CITIES[2];
            const isSelected = selectedCity?.toLowerCase().includes(city.searchQuery.split(',')[0].toLowerCase());
            const isCurrentlyLoading = isLoading === city.name;
            
            return (
              <motion.div
                key={city.name}
                transition={{ duration: 0.2 }}
                onClick={() => handleCitySelect(city)}
                className={`
                  relative overflow-hidden rounded-xl cursor-pointer
                  h-20 w-full group
                  transition-all duration-300 ease-in-out
                  ${isSelected ? "border-[3px] border-blue-600" : ""}
                  ${isCurrentlyLoading ? "opacity-70 pointer-events-none" : ""}
                `}
              >
                {/* Background Image */}
                <div 
                  className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                  style={{ backgroundImage: `url(${city.imageUrl})` }}
                />
                
                {/* Overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/20" />
                
                {/* Content */}
                <div className="relative z-10 h-full flex items-center px-4">
                  <h3 className="text-white text-lg font-semibold tracking-wide">
                    {city.displayName}
                  </h3>
                  
                  {/* Loading Spinner */}
                  {isCurrentlyLoading && (
                    <div className="flex items-center justify-center ml-auto">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </div>
      </div>
      
      <div className="text-center">
        <p className="text-sm text-gray-500">
          Select a city to get started with your housing search
        </p>
      </div>
    </div>
  );
}; 