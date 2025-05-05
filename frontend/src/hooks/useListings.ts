"use client";
import { useState, useEffect, useCallback } from "react";
import { Listing, FilterValues, ListingIntent, ListingSource } from "@/types";

interface UseListingsReturn {
  listings: Listing[];
  filteredListings: Listing[];
  isLoading: boolean;
  error: string | null;
  fetchListings: (forceRefresh?: boolean) => Promise<Listing[]>;
  filterListings: (filters: FilterValues, searchTerm?: string) => void;
  lastFetchTime: number;
  getTimeSinceLastFetch: () => string;
  totalCount: number;
  facebookCount: number;
  craigslistCount: number;
}

const LISTINGS_CACHE_KEY = "casava-listings-cache";
const CACHE_DURATION = 5 * 60 * 1000; 

interface CachedListingsData {
  timestamp: number;
  listings: Listing[];
}

export default function useListings(): UseListingsReturn {
  const [listings, setListings] = useState<Listing[]>([]);
  const [filteredListings, setFilteredListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchTime, setLastFetchTime] = useState<number>(0);
  const [facebookCount, setFacebookCount] = useState<number>(0);
  const [craigslistCount, setCraigslistCount] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [currentFilters, setCurrentFilters] = useState<FilterValues | null>(null);

  const isCacheValid = useCallback((): boolean => {
    if (typeof window === "undefined") return false;
    try {
      const cached = localStorage.getItem(LISTINGS_CACHE_KEY);
      if (!cached) return false;
      const { timestamp } = JSON.parse(cached) as CachedListingsData;
      return Date.now() - timestamp < CACHE_DURATION;
    } catch (e) {
      console.error("error checking cache validity:", e);
      return false;
    }
  }, []);

  const getFromCache = useCallback((): Listing[] | null => {
    if (typeof window === "undefined") return null;
    try {
      const cached = localStorage.getItem(LISTINGS_CACHE_KEY);
      if (!cached) return null;
      const { listings, timestamp } = JSON.parse(cached) as CachedListingsData;
      setLastFetchTime(timestamp);
      return listings;
    } catch (e) {
      console.error("error getting from cache:", e);
      return null;
    }
  }, [setLastFetchTime]);

  const saveToCache = useCallback((listingsData: Listing[]) => {
    if (typeof window === "undefined") return;
    try {
      const cacheData: CachedListingsData = {
        timestamp: Date.now(),
        listings: listingsData,
      };
      localStorage.setItem(LISTINGS_CACHE_KEY, JSON.stringify(cacheData));
      setLastFetchTime(cacheData.timestamp);
    } catch (e) {
      console.error("error saving to cache:", e);
    }
  }, [setLastFetchTime]);

  const sortListingsByDate = useCallback((listingsToSort: Listing[]): Listing[] => {
    return [...listingsToSort].sort((a, b) => {
      const dateA = new Date(a.post_time).getTime();
      const dateB = new Date(b.post_time).getTime();
      return dateB - dateA;
    });
  }, []);

  const processListingCounts = useCallback((listingsData: Listing[]) => {
    const fbCount = listingsData.filter(
      (listing) => listing.source === ListingSource.FACEBOOK
    ).length;
    const clCount = listingsData.filter(
      (listing) => listing.source === ListingSource.CRAIGSLIST
    ).length;
    setFacebookCount(fbCount);
    setCraigslistCount(clCount);
    setTotalCount(listingsData.length);
  }, [setFacebookCount, setCraigslistCount, setTotalCount]);

  const fetchListings = useCallback(async (forceRefresh?: boolean): Promise<Listing[]> => {
    setIsLoading(true);
    setError(null);
 
    try {
      console.log("fetching listings from backend api...");
      const apiUrl = `http://localhost:3001/api/listings`;
     
      const response = await fetch(apiUrl, {
        cache: forceRefresh ? "no-cache" : "default",
        headers: { "Content-Type": "application/json" }
      });
     
      if (!response.ok) {
        throw new Error(`api error: ${response.status}`);
      }
     
      const data = await response.json();
      console.log(`api returned ${data.data?.length || 0} listings`);
     
      if (!data.data || data.data.length === 0) {
        console.log("no listings found, you may need to run the scraper first");
      }
     
      const listingsData = data.data || [];
      const sortedListings = sortListingsByDate(listingsData);
      
      processListingCounts(sortedListings);
      setListings(sortedListings);
      setFilteredListings(sortedListings);
      saveToCache(sortedListings);
     
      return sortedListings;
    } catch (err) {
      console.error("error fetching listings:", err);
      setError("failed to load listings. please ensure the backend is running.");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [sortListingsByDate, processListingCounts, saveToCache]);
 
  const filterListings = useCallback((filters: FilterValues, searchTerm: string = ""): void => {
    const updatedFilters = {
      ...filters,
      location: searchTerm || (filters?.city !== 'Seattle' ? filters?.city : undefined),
    };
    setCurrentFilters(updatedFilters);
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const getTimeSinceLastFetch = useCallback((): string => {
    if (!lastFetchTime) return "never";
    const elapsed = Date.now() - lastFetchTime;
    const minutes = Math.floor(elapsed / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }, [lastFetchTime]);

  return {
    listings,
    filteredListings,
    isLoading,
    error,
    fetchListings,
    filterListings,
    lastFetchTime,
    getTimeSinceLastFetch,
    totalCount,
    facebookCount,
    craigslistCount,
  };
}