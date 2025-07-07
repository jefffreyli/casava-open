/** @jsxImportSource react */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { Listing } from "@/types";
import { SearchMetadata } from "@/types/listing";
import { UserPreferences } from "@/components/assistant/PreferencesModal";
import { CitiesAPI, City } from "@/lib/cities-api-client";
import { AssistantAPI } from "@/lib/assistant-api-client";
import { usePinnedListings } from "@/hooks/usePinnedListings";
import { toast } from "sonner";
import { PINNED_LISTINGS_CONFIG } from "@/constants/pinnedListings";

export const useAssistantResults = () => {
  const router = useRouter();
  const { status } = useAuth();
  const {
    getPinnedListings,
    replaceAllPinnedListings,
    unpinListing,
    reorderPinnedListings,
    checkPinnedStatus,
  } = usePinnedListings();

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [allAvailableListings, setAllAvailableListings] = useState<Listing[]>(
    []
  );
  const [otherListings, setOtherListings] = useState<Listing[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [userCities, setUserCities] = useState<City[]>([]);
  const [searchMetadata, setSearchMetadata] = useState<SearchMetadata | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  // Use refs to maintain stable references to dependencies
  const userCitiesRef = useRef<City[]>([]);
  const getPinnedListingsRef = useRef(getPinnedListings);

  // Request deduplication
  const ongoingRequestRef = useRef<Promise<void> | null>(null);

  // Update refs when dependencies change
  useEffect(() => {
    userCitiesRef.current = userCities;
  }, [userCities]);

  useEffect(() => {
    getPinnedListingsRef.current = getPinnedListings;
  }, [getPinnedListings]);

  // Cache city filter function to prevent recreations
  const cityFilterRef =
    useRef<(listing: Listing, cities: City[]) => boolean>(null);
  if (!cityFilterRef.current) {
    cityFilterRef.current = (listing: Listing, cities: City[]): boolean => {
      if (!cities || cities.length === 0) return true; // If no cities, don't filter

      const listingCity =
        typeof listing.address === "string"
          ? listing.address
          : listing.address?.city;

      // Check if listing matches any of the user's cities
      return cities.some((city) => {
        return (
          listingCity?.toLowerCase() === city.name?.toLowerCase() ||
          listingCity
            ?.toLowerCase()
            .includes(city.displayName?.toLowerCase().split(",")[0] || "")
        );
      });
    };
  }

  // Computed values
  const topListings = useMemo(() => {
    // Get all listings that are currently pinned and sort by rank
    const pinnedListings = allAvailableListings
      .map((listing) => {
        const pinStatus = checkPinnedStatus(listing.id);
        return {
          listing,
          pinStatus,
        };
      })
      .filter((item) => item.pinStatus.isPinned)
      .sort((a, b) => (a.pinStatus.rank || 0) - (b.pinStatus.rank || 0))
      .map((item) => item.listing);

    return pinnedListings.slice(0, PINNED_LISTINGS_CONFIG.MAX_PINNED_LISTINGS);
  }, [allAvailableListings, checkPinnedStatus]);

  // Fetch rankings from API - now stable and doesn't depend on changing values
  const fetchRankings = useCallback(
    async (prefs: UserPreferences, userInput?: string) => {
      // Check if there's already an ongoing request
      if (ongoingRequestRef.current) {
        console.log("[fetchRankings] Request already in progress, waiting...");
        try {
          await ongoingRequestRef.current;
          return; // The ongoing request will handle the state updates
        } catch {
          console.log(
            "[fetchRankings] Ongoing request failed, proceeding with new request"
          );
        }
      }

      // Create the request promise
      const requestPromise = (async () => {
        try {
          setIsLoading(true);
          setError(null);

          // Use refs to get current values
          const currentUserCities = userCitiesRef.current;
          const currentGetPinnedListings = getPinnedListingsRef.current;

          // First, try to get pinned listings to establish available listings
          const pinnedListings = await currentGetPinnedListings();

          if (pinnedListings.length > 0) {
            // If we have pinned listings, include them in available listings
            setAllAvailableListings(pinnedListings);

            // Still fetch other matches from API for the bottom section
            try {
              const results = await AssistantAPI.getPersonalizedResults(
                prefs,
                userInput
              );

              // Combine all listings for available listings pool
              const allListings = [
                ...pinnedListings,
                ...(results.topListings || []),
                ...(results.otherMatches || []),
              ];

              // Remove duplicates based on listing ID
              const uniqueListings = allListings.filter(
                (listing, index, arr) =>
                  arr.findIndex((l) => l.id === listing.id) === index
              );

              setAllAvailableListings(uniqueListings);

              // Filter other listings by user's cities and exclude pinned ones
              const pinnedIds = new Set(
                pinnedListings.map((listing) => listing.id)
              );
              const filteredOtherListings = [
                ...(results.topListings || []),
                ...(results.otherMatches || []),
              ].filter((listing) => {
                if (pinnedIds.has(listing.id)) return false; // Exclude pinned listings
                return cityFilterRef.current!(listing, currentUserCities);
              });

              setOtherListings(filteredOtherListings);
              setSearchMetadata(results.searchMetadata);
            } catch (apiError) {
              console.error("Error fetching other matches:", apiError);
              setOtherListings([]);
            }
          } else {
            // If no pinned listings, fall back to API results
            const results = await AssistantAPI.getPersonalizedResults(
              prefs,
              userInput
            );

            // Filter results by city
            const filteredTopListings = (results.topListings || []).filter(
              (listing) => cityFilterRef.current!(listing, currentUserCities)
            );
            const filteredOtherListings = (results.otherMatches || []).filter(
              (listing) => cityFilterRef.current!(listing, currentUserCities)
            );

            // Set all available listings for potential pinning
            setAllAvailableListings([
              ...filteredTopListings,
              ...filteredOtherListings,
            ]);
            setOtherListings(filteredOtherListings);
            setSearchMetadata(results.searchMetadata);
          }
        } catch (error) {
          console.error("Error fetching rankings:", error);
          setError(
            "Failed to load personalized results. Please try again later."
          );

          // Show empty results on error instead of fake data
          setAllAvailableListings([]);
          setOtherListings([]);
        } finally {
          setIsLoading(false);
        }
      })();

      // Store the request promise
      ongoingRequestRef.current = requestPromise;

      try {
        await requestPromise;
      } finally {
        // Clear the ongoing request reference
        ongoingRequestRef.current = null;
      }
    },
    [] // Empty dependency array - function is now stable
  );

  // Initialize data
  useEffect(() => {
    const initializeData = async () => {
      // Wait for session to be loaded
      if (status === "loading") {
        return;
      }

      if (status === "unauthenticated") {
        router.push("/signin");
        return;
      }

      // Try to get preferences from database first, then localStorage
      let parsedPreferences = null;
      
      try {
        // First try to get from database
        const dbPreferences = await AssistantAPI.getUserPreferences();
        if (dbPreferences) {
          // Convert database format to the expected format
          parsedPreferences = {
            budget: {
              min: dbPreferences.budgetMin || 0,
              max: dbPreferences.budgetMax || 5000,
            },
            bedrooms: dbPreferences.bedrooms || 1,
            bathrooms: dbPreferences.bathrooms || 1,
            lifestyle: dbPreferences.lifestyle || [],
            priorities: dbPreferences.priorities || ['price', 'location', 'amenities', 'vibe'],
            moveInDate: dbPreferences.moveInDate || new Date().toISOString().split('T')[0],
            duration: dbPreferences.duration || 'flexible',
            city: dbPreferences.city || 'Seattle, WA, USA',
          };
          // Also save to localStorage for offline access
          localStorage.setItem("assistantPreferences", JSON.stringify(parsedPreferences));
        }
      } catch (error) {
        console.error("Failed to fetch preferences from database:", error);
      }
      
      // If no database preferences, check localStorage
      if (!parsedPreferences) {
        const storedPreferences = localStorage.getItem("assistantPreferences");
        if (!storedPreferences) {
          router.push("/assistant/preferences");
          return;
        }
        parsedPreferences = JSON.parse(storedPreferences);
      }

      setPreferences(parsedPreferences);

      // Fetch user cities
      try {
        const cities = await CitiesAPI.getUserCities();
        setUserCities(cities);
      } catch (error) {
        console.error("Failed to fetch user cities:", error);
      }

      // Fetch rankings after session is ready
      fetchRankings(parsedPreferences);
    };

    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, status]); // fetchRankings is intentionally excluded to prevent infinite loops

  // Cleanup ongoing request on unmount
  useEffect(() => {
    return () => {
      ongoingRequestRef.current = null;
    };
  }, []);

  // Action handlers
  const handleRefinePreferences = useCallback(() => {
    // This will be handled by opening the modal in the component
    console.log("Opening preferences modal");
  }, []);

  const handlePreferencesUpdate = useCallback(
    async (newPreferences: UserPreferences) => {
      setPreferences(newPreferences);
      
      // Save to both database and localStorage
      try {
        await AssistantAPI.saveUserPreferences(newPreferences);
      } catch (error) {
        console.error("Failed to save preferences to database:", error);
        toast.error("Failed to save preferences, using local storage as backup");
      }
      
      localStorage.setItem(
        "assistantPreferences",
        JSON.stringify(newPreferences)
      );
      
      await fetchRankings(newPreferences);
    },
    [fetchRankings]
  );

  const handleGenerateNewTop3 = useCallback(async () => {
    if (!preferences) return;

    try {
      setIsLoading(true);
      setError(null);

      // Fetch fresh results from API
      const results = await AssistantAPI.getPersonalizedResults(preferences);

      if (results.topListings && results.topListings.length > 0) {
        // Extract the top 3 listing IDs
        const top3Ids = results.topListings
          .slice(0, 3)
          .map((listing) => listing.id);

        // Replace all pinned listings with new top 3
        const success = await replaceAllPinnedListings(top3Ids);

        if (success) {
          // Update available listings to include the new top 3
          const newListings = results.topListings.slice(0, 3);
          const existingIds = new Set(allAvailableListings.map((l) => l.id));
          const uniqueNewListings = newListings.filter(
            (l) => !existingIds.has(l.id)
          );
          setAllAvailableListings((prev) => [...prev, ...uniqueNewListings]);

          toast.success("New top 3 generated successfully!");
        }
      }
    } catch (error) {
      console.error("Error generating new top 3:", error);
      setError("Failed to generate new top 3 listings");
    } finally {
      setIsLoading(false);
    }
  }, [preferences, replaceAllPinnedListings, allAvailableListings]);

  const handleUnpinListing = useCallback(
    async (listingId: string) => {
      try {
        const success = await unpinListing(listingId);
        if (success) {
          toast.success("", {
            description: "Listing unpinned successfully",
            style: {
              color: "orange",
            },
          });
        }
      } catch (error) {
        console.error("Error unpinning listing:", error);
        toast.error("Failed to unpin listing");
      }
    },
    [unpinListing]
  );

  const handleReorderListing = useCallback(
    async (listingId: string, direction: "up" | "down") => {
      try {
        // Get current pin status to find the rank
        const currentStatus = checkPinnedStatus(listingId);
        if (!currentStatus.isPinned || !currentStatus.rank) return;

        const currentRank = currentStatus.rank;
        const newRank = direction === "up" ? currentRank - 1 : currentRank + 1;

        // Check bounds (ranks are MIN_RANK to MAX_RANK)
        if (
          newRank < PINNED_LISTINGS_CONFIG.MIN_RANK ||
          newRank > PINNED_LISTINGS_CONFIG.MAX_RANK
        )
          return;

        // Find the listing that currently has the target rank
        const targetListing = topListings.find((listing) => {
          const status = checkPinnedStatus(listing.id);
          return status.rank === newRank;
        });

        if (!targetListing) return;

        // Swap the ranks
        const listingRanks = [
          { listingId: listingId, rank: newRank },
          { listingId: targetListing.id, rank: currentRank },
        ];

        const success = await reorderPinnedListings(listingRanks);
        if (!success) {
          toast.error("Failed to reorder listing");
        }
      } catch (error) {
        console.error("Error reordering listing:", error);
        toast.error("Failed to reorder listing");
      }
    },
    [checkPinnedStatus, topListings, reorderPinnedListings]
  );

  return {
    // State
    isLoading,
    topListings,
    otherListings,
    preferences,
    searchMetadata,
    error,
    selectedListing,
    setSelectedListing,

    // Actions
    handleRefinePreferences,
    handlePreferencesUpdate,
    handleGenerateNewTop3,
    handleUnpinListing,
    handleReorderListing,
    checkPinnedStatus,
  };
};
