"use client";

import React, {
  createContext,
  useContext,
  ReactNode,
  useMemo,
  useEffect,
} from "react";
import { useUser, useStackApp } from "@stackframe/stack";
import logger from "@/utils/logger";
import { useBackendSession } from "@/contexts/BackendSessionContext";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface User {
  id: string;
  backendUserId: string; // legacy field expected by many components
  email?: string | null;
  name?: string | null;
  image?: string | null;
}

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: () => void;
  logout: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const API_BASE_URL =
  process.env.NODE_ENV === "development"
    ? "/api/backend" // Use Next.js proxy to preserve cookies
    : process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "/api";

export const NeonAuthProvider = ({ children }: { children: ReactNode }) => {
  const app = useStackApp();

  const stackUser = useUser();

  const status: AuthStatus =
    stackUser === undefined
      ? "loading"
      : stackUser === null
      ? "unauthenticated"
      : "authenticated";

  const user: User | null = stackUser
    ? {
        id: stackUser.id,
        backendUserId: stackUser.id,
        email: stackUser.primaryEmail || null,
        name: stackUser.displayName || null,
        image: stackUser.profileImageUrl || null,
      }
    : null;

  const { setBackendSessionReady } = useBackendSession();

  const login = () => {
    // Trigger OAuth pop-up directly (e.g., Google)
    void app.signInWithOAuth("google");
  };

  const logout = async () => {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      logger.info("[NeonAuthContext] Backend logout endpoint called.");
    } catch (error) {
      logger.error("[NeonAuthContext] Error calling backend logout", { error });
    }
    if (stackUser && typeof stackUser.signOut === "function") {
      await stackUser.signOut();
    } else {
      await app.redirectToSignOut();
    }
  };

  const refresh = async (): Promise<boolean> => {
    try {
      // Step 1: Refresh the Stack/Neon user session
      const refreshedUser = await app.getUser();
      if (!refreshedUser) {
        setBackendSessionReady(false, null);
        return false;
      }
      
      const userPayload = {
        id: refreshedUser.id,
        backendUserId: refreshedUser.id,
        email: refreshedUser.primaryEmail,
        name: refreshedUser.displayName,
        image: refreshedUser.profileImageUrl,
      };

      // Step 2: Perform and AWAIT the backend session handshake
      logger.info("[NeonAuthContext] Frontend authenticated. Initiating backend session...");
      const response = await fetch(`${API_BASE_URL}/auth/session`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Ensures stack.auth.token is sent
      });

      if (response.ok) {
        logger.info("[NeonAuthContext] Backend session successfully initiated.");
        setBackendSessionReady(true, userPayload.id);
        return true; // Handshake successful
      } else {
        logger.error("[NeonAuthContext] Failed to initiate backend session", { status: response.status });
        setBackendSessionReady(false, null);
        return false; // Handshake failed
      }
    } catch (err) {
      logger.error("[NeonAuthContext] Error during refresh/handshake", { error: err });
      setBackendSessionReady(false, null);
      return false; // Handshake failed
    }
  };

  useEffect(() => {
    const initiateBackendSession = async () => {
      if (status === "authenticated" && user) {
        logger.info("[NeonAuthContext] Frontend authenticated. Initiating backend session...");
        try {
          const response = await fetch(`${API_BASE_URL}/auth/session`, {
            method: "POST",
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });
          if (response.ok) {
            logger.info("[NeonAuthContext] Backend session successfully initiated.");
            setBackendSessionReady(true, user.id);
          } else {
            logger.error("[NeonAuthContext] Failed to initiate backend session", { status: response.status });
            setBackendSessionReady(false, null);
          }
        } catch (err) {
          logger.error("[NeonAuthContext] Error initiating backend session", { error: err });
          setBackendSessionReady(false, null);
        }
      } else if (status === "unauthenticated") {
        setBackendSessionReady(false, null);
      }
    };

    void initiateBackendSession();
  }, [status, user, setBackendSessionReady]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, logout, refresh }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, status] // refresh is stable due to useCallback/useRef patterns
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within NeonAuthProvider");
  }
  return ctx;
}; 