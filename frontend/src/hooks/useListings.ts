"use client";
import { useState, useEffect, useCallback } from "react";
import { Listing, FilterValues, ListingSource } from "@/types";
import useSWR from "swr";

const fetcher = async (url: string) => {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate, br",
    },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch listings");
  }

  return response.json();
};

export default function useListings() {
  const fetchUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/listings`;
  const [listings, setListings] = useState<Listing[]>([]);

  const { data, error, isLoading, mutate } = useSWR<Listing[]>(
    fetchUrl,
    fetcher,
    {
      revalidateOnFocus: false,
    }
  );

  setListings(data || []);

  return {
    listings,
    error,
    isLoading,
    mutate,
  };
}
