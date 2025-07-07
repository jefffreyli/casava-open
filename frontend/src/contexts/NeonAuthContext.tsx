"use client";

import React, {
  createContext,
  useContext,
  ReactNode,
  useMemo,
} from "react";
import { useUser, useStackApp } from "@stackframe/stack";
import logger from "@/utils/logger";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface User {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
}

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: () => void;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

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
        email: stackUser.primaryEmail,
        name: stackUser.displayName,
        image: stackUser.profileImageUrl,
      }
    : null;

  const login = () => {
    // Trigger OAuth pop-up directly (e.g., Google)
    void app.signInWithOAuth("google");
  };

  const logout = async () => {
    if (stackUser) {
      await stackUser.signOut();
    } else {
      // Fallback – ensure we land on sign-out route regardless of auth state
      await app.redirectToSignOut();
    }
  };

  const refresh = async () => {
    // Re-fetch the user object
    await app.getUser();
  };

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, logout, refresh }),
    [user, status]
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