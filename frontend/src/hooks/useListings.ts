"use client";
import { useState, useEffect, useCallback } from "react";
import { FilterValues, ListingSource, Listing } from "@/types";
import useSWR from "swr";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

const fetcher = async (url: string) => {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate, br",
    },
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch listings");
  }

  return response.json();
};

export default function useListings() {
  const fetchUrl = `${API_BASE_URL}/listings`;
  const [listings, setListings] = useState<Listing[]>([]);

  const { data, error, isLoading, mutate } = useSWR<Listing[]>(
    fetchUrl,
    fetcher,
    {
      revalidateOnFocus: false,
    }
  );

  useEffect(() => {
    if (data) {
      setListings(data);
    }
  }, [data]);

  return {
    listings,
    error,
    isLoading,
    mutate,
  };
}
