import { useState, useEffect } from "react";
import { Listing } from "@/types";
import useSWR from "swr";
import { useSession, signOut } from "next-auth/react";
import { useBackendSession } from "@/contexts/BackendSessionContext";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

const fetcher = async (
  url: string,
  userIdForLog: string | null | undefined
) => {
  logger.debug(
    `[useListings fetcher] Fetching for user ${
      userIdForLog || "N/A"
    } from URL: ${url}`
  );
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "include",
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({
      message: `HTTP error ${response.status} for user ${
        userIdForLog || "N/A"
      } fetching listings.`,
    }));
    logger.error(
      `[useListings fetcher] Failed to fetch listings for user ${
        userIdForLog || "N/A"
      } from ${url}. Status: ${response.status}`,
      errorBody
    );
    const error = new Error(
      errorBody.message ||
        `Failed to fetch listings: ${response.status} ${response.statusText}`
    );
    (error as any).status = response.status; // Attach status to error object for SWR's onError
    throw error;
  }
  const data = await response.json();
  logger.debug(
    `[useListings fetcher] Successfully fetched ${
      Array.isArray(data) ? data.length : 0
    } listings for user ${userIdForLog || "N/A"} from ${url}`
  );
  return data;
};

export default function useListings() {
  const { data: session, status: sessionStatus } = useSession();
  const { isBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();

  const activeBackendUserId = isBackendSessionReady
    ? currentReadyBackendUserId
    : null;

  const swrKey =
    activeBackendUserId && isBackendSessionReady
      ? [`${API_BASE_URL}/listings`, activeBackendUserId]
      : null;

  const {
    data: fetchedData,
    error,
    isLoading: swrIsLoading,
    mutate,
  } = useSWR<Listing[]>(
    swrKey,
    (keyArray) => fetcher(keyArray[0], keyArray[1]),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      onError: (err: any) => {
        // SWR's global onError callback for this hook
        logger.error("[useListings] SWR onError triggered:", err);
        if (err.status === 401 || err.status === 403) {
          logger.warn(
            "[useListings] SWR received 401/403 error. Initiating signOut."
          );
          signOut({ callbackUrl: "/signin?error=SessionExpired" });
        }
      },
      shouldRetryOnError: (err: any) => {
        // Still useful for non-auth errors
        return err.status !== 401 && err.status !== 403;
      },
    }
  );

  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    if (activeBackendUserId && isBackendSessionReady && fetchedData) {
      logger.debug(
        `[useListings] useEffect: Data received for ready user ${activeBackendUserId}. Updating listings. Count: ${fetchedData.length}.`
      );
      setListings(fetchedData);
    } else if (!activeBackendUserId || !isBackendSessionReady) {
      if (listings.length > 0) {
        logger.debug(
          `[useListings] useEffect: Clearing listings. activeBackendUserId: ${activeBackendUserId}, isBackendSessionReady: ${isBackendSessionReady}.`
        );
        setListings([]);
      }
    }
  }, [
    fetchedData,
    activeBackendUserId,
    isBackendSessionReady,
    listings.length,
  ]);

  useEffect(() => {
    if (
      error &&
      (error as any).status !== 401 &&
      (error as any).status !== 403
    ) {
      // Only clear for non-auth errors, as auth errors are handled by signOut
      logger.warn(
        "[useListings] SWR reported a non-auth error, clearing listings locally.",
        error
      );
      setListings([]);
    }
  }, [error]);

  const isLoading =
    sessionStatus === "loading" ||
    (sessionStatus === "authenticated" &&
      (!activeBackendUserId || !isBackendSessionReady)) ||
    (swrKey && swrIsLoading);

  return { listings, error, isLoading, mutate };
}
