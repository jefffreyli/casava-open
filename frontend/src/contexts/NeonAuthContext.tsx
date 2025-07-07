"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import logger from "@/utils/logger";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface User {
  id: string;
  email?: string;
  name?: string;
  image?: string;
  role?: string;
  backendUserId?: string;
}

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: () => void;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const BACKEND_API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/backend";
const STACK_PROJECT_ID = process.env.NEXT_PUBLIC_STACK_PROJECT_ID!;

function buildLoginUrl(): string {
  // Neon (Stack) hosted login – adjust if the service URL differs
  const redirectUri = `${window.location.origin}/oauth/callback`;
  return `https://stack-auth.com/project/${STACK_PROJECT_ID}/login?redirect_uri=${encodeURIComponent(
    redirectUri
  )}`;
}

export const NeonAuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const refresh = async () => {
    setStatus("loading");
    try {
      const res = await fetch(`${BACKEND_API_URL}/auth/me`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setUser({
          id: data.user.id,
          backendUserId: data.user.id,
          email: data.user.email,
          name: data.user.name,
          role: data.user.role,
        });
        setStatus("authenticated");
      } else {
        setUser(null);
        setStatus("unauthenticated");
      }
    } catch (err) {
      logger.error("[NeonAuthProvider] refresh failed", err instanceof Error ? err.message : String(err));
      setUser(null);
      setStatus("unauthenticated");
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const login = () => {
    window.location.href = buildLoginUrl();
  };

  const logout = async () => {
    try {
      await fetch(`${BACKEND_API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      logger.warn("[NeonAuthProvider] logout request failed", err instanceof Error ? err.message : String(err));
    } finally {
      setUser(null);
      setStatus("unauthenticated");
      window.location.href = "/";
    }
  };

  const value: AuthContextValue = { user, status, login, logout, refresh };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within NeonAuthProvider");
  }
  return ctx;
}; 