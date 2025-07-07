// frontend/src/components/auth/session-manager.tsx
"use client";
import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import logger from "@/utils/logger";
import { useBackendSession } from "@/contexts/BackendSessionContext";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

let backendSessionInitiationAttemptedForCurrentAuthSession = false;

// callBackendRefreshToken function removed as it was unused

async function initiateAndSetBackendCookies(
  nextAuthSessionUser: { backendUserId?: string } | null | undefined,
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
      error instanceof Error ? error : String(error)
    );
    setBackendSessionReadyCallback(false, backendUserId); // Set as not ready on error
    return false;
  }
}

export const SessionManager = () => {
  const { data: session, status } = useSession();
  const { setBackendSessionReady, currentReadyBackendUserId } =
    useBackendSession();
  const sessionInitialized = useRef(false);

  useEffect(() => {
    const initializeBackendSession = async () => {
      const currentAuthBackendUserId = session?.user?.backendUserId;

      // Only proceed if:
      // 1. Session is authenticated
      // 2. We have a backend user ID
      // 3. Backend session isn't already ready for this user
      if (
        status === "authenticated" &&
        currentAuthBackendUserId &&
        currentReadyBackendUserId !== currentAuthBackendUserId
      ) {
        try {
          logger.info("[SessionManager] Initializing backend session", {
            backendUserId: currentAuthBackendUserId,
          });

          const response = await fetch("/api/backend/auth/initiate-session", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include", // Important for cookies
            body: JSON.stringify({
              userIdFromNextAuth: currentAuthBackendUserId,
            }),
          });

          if (response.ok) {
            logger.info(
              "[SessionManager] Backend session established successfully"
            );
            setBackendSessionReady(true, currentAuthBackendUserId);
          } else {
            const errorData = await response.json().catch(() => ({}));
            logger.error(
              "[SessionManager] Failed to establish backend session",
              {
                status: response.status,
                error: errorData,
              }
            );
            setBackendSessionReady(false, currentAuthBackendUserId);
          }
        } catch (error) {
          logger.error(
            "[SessionManager] Error initializing backend session:",
            error instanceof Error ? error : String(error)
          );
          setBackendSessionReady(false, currentAuthBackendUserId);
        }
      }
    };

    // Handle unauthenticated state
    if (status === "unauthenticated") {
      logger.info(
        "[SessionManager] User unauthenticated, resetting backend session"
      );
      setBackendSessionReady(false, null);
      sessionInitialized.current = false;
      return;
    }

    // Handle authenticated state
    if (status === "authenticated") {
      initializeBackendSession();
    }
  }, [session, status, setBackendSessionReady, currentReadyBackendUserId]);

  // This component doesn't render anything visible
  return null;
};
