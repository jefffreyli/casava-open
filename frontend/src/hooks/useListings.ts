"use client";

import { useEffect, useMemo } from "react";
import { Listing } from "@/types";

import useSWRInfinite, { SWRInfiniteKeyLoader } from "swr/infinite";
import { useSession, signOut } from "next-auth/react";
import { useBackendSession } from "@/contexts/BackendSessionContext";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

const PAGE_SIZE = 12;

interface PaginatedListingsResponse {
  listings: Listing[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
}

interface ServerSideFilters {
  feedId?: string | null;
}

const fetcher = async (url: string): Promise<PaginatedListingsResponse> => {
  logger.debug(`[useListings fetcher] Fetching from URL: ${url}`);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "include",
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({
      message: `HTTP error ${response.status} fetching listings.`,
    }));
    logger.error(
      `[useListings fetcher] Failed to fetch listings from ${url}. Status: ${response.status}`,
      errorBody
    );
    const error = new Error(
      errorBody.message ||
        `Failed to fetch listings: ${response.status} ${response.statusText}`
    );
    (error as any).status = response.status;
    throw error;
  }

  // Type the raw response data before mapping
  const rawData: {
    listings: any[];
    totalCount: number;
    currentPage: number;
    pageSize: number;
  } = await response.json();

  const mappedListings: Listing[] = rawData.listings.map((l: any): Listing => {
    // Basic type conversion and structuring
    const priceAsNumber =
      typeof l.price === "string" ? parseFloat(l.price) : l.price;

    return {
      ...l, // Spread all existing fields first
      id: l.id,
      feedId: l.feedId,
      title: l.title || "Untitled Listing",
      description: l.description,
      address: {
        // Construct the address object
        street: l.addressStreet || "Not specified",
        city: l.addressCity || "Unknown City",
        state: l.addressState || "N/A",
        postalCode: Number(l.addressPostalCode) || 0,
        country: l.addressCountry || "USA",
      },
      price: isNaN(priceAsNumber) ? 0 : priceAsNumber, // Ensure price is a number, default to 0
      availableFrom: l.availableFrom, // Keep as string
      availableTo: l.availableTo, // Keep as string
      postTime: l.postTime, // Keep as string
      rooms: Number(l.rooms) || undefined,
      bathrooms: Number(l.bathrooms) || undefined,
      amenities: Array.isArray(l.amenities) ? l.amenities : [], // Ensure amenities is an array
      images: Array.isArray(l.images)
        ? l.images
        : l.imageUrl
        ? Array.isArray(l.imageUrl)
          ? l.imageUrl
          : [l.imageUrl]
        : [],
      parking: l.parking, // Keep as is, type allows boolean | string
      genderPreference: l.genderPreference,
      utilitiesIncluded: l.utilitiesIncluded,
      contactInfo: l.contactInfo,
      contactMethod: l.contactMethod,
      securityDeposit: l.securityDeposit,
      userName: l.userName,
      postUrl: l.postUrl || "",
      intent: l.intent,
      source: l.source,
      userId: l.userId,
      propertyType: l.propertyType || l.title || "Unknown Type", // Ensure propertyType exists
    };
  });

  logger.debug(
    `[useListings fetcher] Successfully fetched and mapped page with ${mappedListings.length} listings from ${url}. Total: ${rawData.totalCount}`
  );

  return {
    ...rawData, // contains totalCount, currentPage, pageSize
    listings: mappedListings,
  };
};

// ... (rest of the useListings hook remains the same as in the previous response)
export default function useListings(serverSideFilters: ServerSideFilters) {
  const { data: session, status: sessionStatus } = useSession();
  const { isBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();

  const activeBackendUserId = isBackendSessionReady
    ? currentReadyBackendUserId
    : null;

  const getKey: SWRInfiniteKeyLoader<PaginatedListingsResponse> = (
    pageIndex,
    previousPageData
  ) => {
    if (!activeBackendUserId || !isBackendSessionReady) {
      logger.debug(
        `[useListings getKey] Null key: session/backend not ready. activeBackendUserId: ${activeBackendUserId}, isBackendSessionReady: ${isBackendSessionReady}`
      );
      return null;
    }

    if (previousPageData && !previousPageData.listings.length) {
      logger.debug(
        "[useListings getKey] Null key: no more listings (previous page was empty)."
      );
      return null;
    }
    if (
      previousPageData &&
      previousPageData.listings.length <
        (previousPageData.pageSize || PAGE_SIZE)
    ) {
      logger.debug(
        "[useListings getKey] Null key: fetched less than page size, likely end."
      );
      return null;
    }

    if (!serverSideFilters) {
      logger.error(
        "[useListings getKey] Null key: serverSideFilters is undefined."
      );
      return null;
    }

    const queryParams = new URLSearchParams();
    queryParams.append("page", (pageIndex + 1).toString());
    queryParams.append("pageSize", PAGE_SIZE.toString());

    if (serverSideFilters.feedId) {
      queryParams.append("feedId", serverSideFilters.feedId);
    }

    const queryString = queryParams.toString();
    const baseUrl = `${API_BASE_URL}/listings`;
    const fullUrl = queryString ? `${baseUrl}?${queryString}` : baseUrl;
    logger.debug(`[useListings getKey] Page: ${pageIndex}, URL: ${fullUrl}`);
    return fullUrl;
  };

  const {
    data: paginatedData,
    error,
    size,
    setSize,
    isLoading: swrIsLoading,
    isValidating,
    mutate,
  } = useSWRInfinite<PaginatedListingsResponse>(getKey, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 5000,
    initialSize: 1,
    revalidateFirstPage: false,
    onError: (err: any) => {
      logger.error("[useListings useSWRInfinite] SWR onError triggered:", err);
      if (err.status === 401 || err.status === 403) {
        signOut({ callbackUrl: "/signin?error=SessionExpired" });
      }
    },
    shouldRetryOnError: (err: any) => {
      return err.status !== 401 && err.status !== 403;
    },
  });

  const listings = useMemo(
    () => (paginatedData ? paginatedData.flatMap((page) => page.listings) : []),
    [paginatedData]
  );
  const totalCount = paginatedData?.[0]?.totalCount ?? 0;

  const isLoadingInitial = !paginatedData && !error && swrIsLoading;

  const isLoadingMore = !!(
    swrIsLoading &&
    paginatedData &&
    paginatedData.length > 0 &&
    size > paginatedData.length
  );

  const hasMore = !!(
    listings &&
    totalCount > 0 &&
    listings.length < totalCount
  );

  const isLoading =
    sessionStatus === "loading" ||
    (sessionStatus === "authenticated" &&
      (!activeBackendUserId || !isBackendSessionReady)) ||
    isLoadingInitial;

  useEffect(() => {
    if (activeBackendUserId && isBackendSessionReady) {
      logger.debug(
        "[useListings] serverSideFilters changed for ready user, resetting SWRInfinite size to 1."
      );
      setSize(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverSideFilters, activeBackendUserId, isBackendSessionReady, setSize]);

  return {
    listings,
    error,
    isLoading,
    isLoadingMore,
    totalCount,
    hasMore,
    size,
    setSize,
    mutate,
    isValidating,
  };
}
