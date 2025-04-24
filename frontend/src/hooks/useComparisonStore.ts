import { useState, useEffect } from "react";
import { Listing } from "@/types";

// Define a type for the comparison store state
interface ComparisonStore {
  selectedListings: Listing[];
  add: (listing: Listing) => void;
  remove: (id: string) => void;
  toggle: (listing: Listing) => void;
  clear: () => void;
  isSelected: (id: string) => boolean;
  count: number;
}

// Create a singleton store object to persist across component renders
const store: {
  listeners: Set<(selectedListings: Listing[]) => void>;
  selectedListings: Listing[];
} = {
  listeners: new Set(),
  selectedListings: [],
};

// Try to initialize with localStorage data if available
if (typeof window !== "undefined") {
  try {
    const savedListings = localStorage.getItem("comparison-listings");
    if (savedListings) {
      store.selectedListings = JSON.parse(savedListings);
    }
  } catch (e) {
    console.error("Failed to load comparison data from localStorage:", e);
  }
}

// Save to localStorage on changes
const saveToLocalStorage = () => {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(
        "comparison-listings",
        JSON.stringify(store.selectedListings)
      );
    } catch (e) {
      console.error("Failed to save comparison data to localStorage:", e);
    }
  }
};

// Function to notify all listeners
const notifyListeners = () => {
  store.listeners.forEach((listener) => listener(store.selectedListings));
  saveToLocalStorage();
};

// Maximum number of listings that can be compared
const MAX_COMPARISON_ITEMS = 3;

/**
 * Custom hook for managing the comparison state across components
 */
export function useComparisonStore(): ComparisonStore {
  const [selectedListings, setSelectedListings] = useState<Listing[]>(
    store.selectedListings
  );

  // Register this component as a listener
  useEffect(() => {
    const listener = (listings: Listing[]) => {
      setSelectedListings([...listings]);
    };

    store.listeners.add(listener);

    // Cleanup on unmount
    return () => {
      store.listeners.delete(listener);
    };
  }, []);

  // Function to add a listing to the comparison
  const add = (listing: Listing) => {
    if (
      store.selectedListings.length < MAX_COMPARISON_ITEMS &&
      !store.selectedListings.some((item) => item.id === listing.id)
    ) {
      store.selectedListings = [...store.selectedListings, listing];
      notifyListeners();
    }
  };

  // Function to remove a listing from the comparison
  const remove = (id: string) => {
    store.selectedListings = store.selectedListings.filter(
      (item) => item.id !== id
    );
    notifyListeners();
  };

  // Function to toggle a listing in the comparison
  const toggle = (listing: Listing) => {
    if (store.selectedListings.some((item) => item.id === listing.id)) {
      remove(listing.id);
    } else {
      add(listing);
    }
  };

  // Function to clear all listings from the comparison
  const clear = () => {
    store.selectedListings = [];
    notifyListeners();
  };

  // Function to check if a listing is already selected
  const isSelected = (id: string) => {
    return store.selectedListings.some((item) => item.id === id);
  };

  return {
    selectedListings,
    add,
    remove,
    toggle,
    clear,
    isSelected,
    count: selectedListings.length,
  };
}

export default useComparisonStore;
