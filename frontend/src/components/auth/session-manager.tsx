// frontend/src/components/auth/session-manager.tsx
"use client";
import { useEffect, useRef, useState } from "react"; // Added useState
import { useSession, signOut } from "next-auth/react";
import logger from "@/utils/logger";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

let isRefreshingBackendToken = false;
let backendRefreshPromise: Promise<boolean> | null = null;
let backendSessionInitiated = false; // Flag to run initiation only once per session load

async function callBackendRefreshToken(): Promise<boolean> {
  // ... (callBackendRefreshToken logic remains the same, uses API_BASE_URL for /auth/refresh)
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
          `[SessionManager] Backend token refresh failed. Status: ${res.status}`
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
      return false;
    } finally {
      isRefreshingBackendToken = false;
      backendRefreshPromise = null;
    }
  })();
  return backendRefreshPromise;
}

async function initiateAndSetBackendCookies(
  nextAuthSession: any
): Promise<void> {
  if (!nextAuthSession?.user?.backendUserId) {
    logger.warn(
      "[SessionManager] Cannot initiate backend session: backendUserId missing from NextAuth session."
    );
    return;
  }
  if (backendSessionInitiated) {
    // Only attempt once per "session load cycle"
    logger.debug(
      "[SessionManager] Backend session initiation already attempted for this lifecycle."
    );
    return;
  }

  logger.info(
    `[SessionManager] Attempting to initiate backend session and set cookies for backend user ID: ${nextAuthSession.user.backendUserId}`
  );
  backendSessionInitiated = true; // Set flag

  try {
    const payload = {
      // Instead of sending tokens from client, send identifier that backend can trust
      // (e.g. backendUserId if backend can map it to a session or re-generate tokens)
      // Or, if backendAccessToken is in NextAuth session, client could send that.
      // Simplest here is to send the backendUserId.
      userIdFromNextAuth: nextAuthSession.user.backendUserId,
      // backendAccessToken: nextAuthSession.backendAccessToken, // if available and needed by backend
      // backendRefreshToken: nextAuthSession.backendRefreshToken // generally don't send this from client
    };

    const res = await fetch(`${API_BASE_URL}/auth/initiate-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "include", // Important for the browser to handle Set-Cookie from this response
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      logger.error(
        `[SessionManager] Failed to initiate backend session. Status: ${res.status}`,
        errorData
      );
      // Optionally handle this error, e.g. by signing out if backend session is critical
      // await signOut({ redirect: true, callbackUrl: "/signin" });
    } else {
      logger.info(
        "[SessionManager] Backend session cookies should now be set by the browser."
      );
    }
  } catch (error) {
    logger.error("[SessionManager] Error calling initiate-session:", error);
  }
}

export function SessionManager() {
  const { data: session, status } = useSession();
  const proactiveRefreshIntervalMs = 14 * 60 * 1000;
  const lastRefreshAttemptRef = useRef<number>(0);
  const [
    isInitialBackendSessionAttempted,
    setIsInitialBackendSessionAttempted,
  ] = useState(false);

  useEffect(() => {
    // Reset flag when session status changes (e.g., user logs out and back in)
    backendSessionInitiated = false;
    setIsInitialBackendSessionAttempted(false);
  }, [status]);

  useEffect(() => {
    let intervalId: NodeJS.Timeout | undefined;

    if (status === "loading") {
      logger.debug("[SessionManager] NextAuth session status is loading.");
      return;
    }

    if (status === "authenticated" && session) {
      logger.info("[SessionManager] NextAuth session is authenticated.");

      // Initiate backend session cookies on first authentication
      if (!isInitialBackendSessionAttempted) {
        initiateAndSetBackendCookies(session);
        setIsInitialBackendSessionAttempted(true); // Mark as attempted for this session
      }

      // Setup proactive backend token refresh
      const attemptProactiveBackendRefresh = async () => {
        // ... (proactive refresh logic as before) ...
        if (
          Date.now() - lastRefreshAttemptRef.current <
          proactiveRefreshIntervalMs / 2
        )
          return;
        lastRefreshAttemptRef.current = Date.now();
        await callBackendRefreshToken();
      };

      // Initial call might be delayed slightly to allow initiateBackendSession to complete
      const initialDelayTimeout = setTimeout(() => {
        attemptProactiveBackendRefresh(); // Initial refresh attempt after a slight delay
        intervalId = setInterval(
          attemptProactiveBackendRefresh,
          proactiveRefreshIntervalMs
        );
        logger.debug(
          `[SessionManager] Proactive backend refresh interval set.`
        );
      }, 2000); // Delay of 2 seconds

      return () => {
        clearTimeout(initialDelayTimeout);
        if (intervalId) clearInterval(intervalId);
      };
    } else {
      logger.info(
        "[SessionManager] NextAuth session is unauthenticated or ended."
      );
      if (intervalId) clearInterval(intervalId);
      backendSessionInitiated = false; // Reset for next login
      setIsInitialBackendSessionAttempted(false);
    }

    // Cleanup function for the main useEffect
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
        logger.debug(
          "[SessionManager] Cleaned up proactive backend refresh interval."
        );
      }
    };
  }, [status, session, isInitialBackendSessionAttempted]); // Add session and isInitial... to dependency array

  return null;
}
