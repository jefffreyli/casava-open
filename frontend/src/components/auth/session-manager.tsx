// frontend/src/components/auth/session-manager.tsx
"use client";
import { useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import logger from "@/utils/logger";
import { useBackendSession } from "@/contexts/BackendSessionContext";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

let isRefreshingBackendToken = false;
let backendRefreshPromise: Promise<boolean> | null = null;
let backendSessionInitiationAttemptedForCurrentAuthSession = false;

async function callBackendRefreshToken(): Promise<boolean> {
  if (isRefreshingBackendToken && backendRefreshPromise) {
    return backendRefreshPromise;
  }
  isRefreshingBackendToken = true;
  backendRefreshPromise = (async () => {
    logger.info(
      `[SessionManager] Attempting to refresh backend token via ${API_BASE_URL}/auth/refresh.`
    );
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        logger.warn(
          `[SessionManager] Backend token refresh failed. Status: ${res.status}. Signing out.`
        );
        await signOut({ redirect: true, callbackUrl: "/signin" });
        return false;
      }
      logger.info("[SessionManager] Backend token refreshed successfully.");
      return true;
    } catch (error: any) {
      logger.error(
        "[SessionManager] Error during backend refresh token call:",
        error
      );
      await signOut({ redirect: true, callbackUrl: "/signin" });
      return false;
    } finally {
      isRefreshingBackendToken = false;
      backendRefreshPromise = null;
    }
  })();
  return backendRefreshPromise;
}

async function initiateAndSetBackendCookies(
  nextAuthSessionUser: any,
  setBackendSessionReadyCallback: (
    isReady: boolean,
    userId?: string | null
  ) => void
): Promise<boolean> {
  const backendUserId = nextAuthSessionUser?.backendUserId;
  if (!backendUserId) {
    logger.warn(
      "[SessionManager] Cannot initiate backend session: backendUserId missing from NextAuth session user."
    );
    setBackendSessionReadyCallback(false, null);
    return false;
  }

  // Check the flag *before* making the API call
  if (backendSessionInitiationAttemptedForCurrentAuthSession) {
    logger.debug(
      `[SessionManager] Backend session initiation already attempted for backendUserId: ${backendUserId}. Assuming previous outcome or waiting for context update.`
    );
    // Do not call setBackendSessionReadyCallback here again unless new info.
    // The effect calling this might re-trigger if session.user object reference changes but content is same.
    // It's safer to let the initial call or context update flow through.
    return true; // Indicate attempt was made, outcome depends on context state.
  }

  logger.info(
    `[SessionManager] Initiating backend session and setting cookies for backend user ID: ${backendUserId}`
  );
  backendSessionInitiationAttemptedForCurrentAuthSession = true;

  try {
    const payload = { userIdFromNextAuth: backendUserId };
    const res = await fetch(`${API_BASE_URL}/auth/initiate-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "include",
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      logger.error(
        `[SessionManager] Failed to initiate backend session for ${backendUserId}. Status: ${res.status}`,
        errorData
      );
      setBackendSessionReadyCallback(false, backendUserId);
      return false;
    } else {
      logger.info(
        `[SessionManager] Backend /auth/initiate-session call successful for ${backendUserId}. Browser should now set cookies.`
      );
      setBackendSessionReadyCallback(true, backendUserId); // Set as ready for this user
      return true;
    }
  } catch (error) {
    logger.error(
      `[SessionManager] Network or other error calling /auth/initiate-session for ${backendUserId}:`,
      error
    );
    setBackendSessionReadyCallback(false, backendUserId); // Set as not ready on error
    return false;
  }
}

export function SessionManager() {
  const { data: session, status } = useSession();
  const { setBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession(); // Get setter and current ready user ID
  const proactiveRefreshIntervalMs = 14 * 60 * 1000;
  const lastRefreshAttemptRef = useRef<number>(0);
  // Use a ref to track the backendUserId for which initiation was last completed successfully or attempted.
  const initiatedForBackendUserIdRef = useRef<string | null | undefined>(null);

  useEffect(() => {
    const currentAuthBackendUserId = session?.user?.backendUserId;

    // Scenario 1: User logs out or session becomes invalid
    if (status === "unauthenticated") {
      if (initiatedForBackendUserIdRef.current !== null) {
        // Only log/reset if there was a previously initiated user
        logger.info(
          "[SessionManager] NextAuth session unauthenticated. Resetting backend session state."
        );
      }
      backendSessionInitiationAttemptedForCurrentAuthSession = false;
      initiatedForBackendUserIdRef.current = null;
      setBackendSessionReady(false, null); // Crucial: ensure context state is reset
      return; // Exit early, no further action needed for unauthenticated state
    }

    // Scenario 2: Session is loading
    if (status === "loading") {
      logger.debug(
        "[SessionManager] NextAuth session loading. Backend session likely not ready yet."
      );
      // Don't reset backendSessionInitiationAttemptedForCurrentAuthSession here,
      // as the session might load with the same user.
      // isBackendSessionReady should ideally be false by default or from previous unauth state.
      return;
    }

    // Scenario 3: Session is authenticated
    if (status === "authenticated" && currentAuthBackendUserId) {
      // Check if the authenticated user has changed
      if (currentAuthBackendUserId !== initiatedForBackendUserIdRef.current) {
        logger.info(
          `[SessionManager] Authenticated user changed or first load. Old: ${initiatedForBackendUserIdRef.current}, New: ${currentAuthBackendUserId}. Resetting initiation attempt flag and backend session readiness.`
        );
        backendSessionInitiationAttemptedForCurrentAuthSession = false;
        // Set to not ready for the new user, until initiateAndSetBackendCookies confirms.
        setBackendSessionReady(false, currentAuthBackendUserId);
        initiatedForBackendUserIdRef.current = currentAuthBackendUserId; // Update tracked user
      }

      // Only attempt initiation if not already attempted for the current user in this "session lifecycle"
      // OR if the context says it's not ready for this specific user (e.g. after a user switch)
      if (
        !backendSessionInitiationAttemptedForCurrentAuthSession ||
        currentReadyBackendUserId !== currentAuthBackendUserId
      ) {
        logger.info(
          `[SessionManager] Attempting backend session initiation for backendUserId: ${currentAuthBackendUserId}. Attempted flag: ${backendSessionInitiationAttemptedForCurrentAuthSession}, Context ready for: ${currentReadyBackendUserId}`
        );
        initiateAndSetBackendCookies(session.user, setBackendSessionReady).then(
          (success) => {
            if (success) {
              logger.info(
                `[SessionManager] Backend session initiation process successful for ${currentAuthBackendUserId}.`
              );
            } else {
              logger.warn(
                `[SessionManager] Backend session initiation process failed for ${currentAuthBackendUserId}.`
              );
            }
          }
        );
      } else {
        logger.debug(
          `[SessionManager] Backend session initiation already handled or context up-to-date for ${currentAuthBackendUserId}. Attempted: ${backendSessionInitiationAttemptedForCurrentAuthSession}, Context ready for: ${currentReadyBackendUserId}`
        );
      }

      // Proactive refresh logic (can remain as is)
      const attemptProactiveBackendRefresh = async () => {
        /* ... */
      };
      const initialRefreshTimeout = setTimeout(() => {
        /* ... */
      }, 2000);
      const proactiveRefreshIntervalId = setInterval(() => {
        /* ... */
      }, proactiveRefreshIntervalMs);
      // ... (cleanup for intervals and timeouts)
      return () => {
        clearTimeout(initialRefreshTimeout);
        if (proactiveRefreshIntervalId)
          clearInterval(proactiveRefreshIntervalId);
      };
    }
  }, [status, session, setBackendSessionReady, currentReadyBackendUserId]); // Add currentReadyBackendUserId

  return null;
}
