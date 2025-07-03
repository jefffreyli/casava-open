"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  UserIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import logger from "@/utils/logger";
import { useSWRConfig } from "swr";
import { useBackendSession } from "@/contexts/BackendSessionContext";

interface ServerSideUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface UserAccountNavProps {
  serverUser: ServerSideUser; // This prop might be less relevant if session is primary source
}

export function UserAccountNav({ serverUser }: UserAccountNavProps) {
  const { data: session, status } = useSession();
  const { mutate } = useSWRConfig(); // SWR global mutate
  const { setBackendSessionReady } = useBackendSession();

  // Prioritize NextAuth session data if available
  const displayUser =
    status === "authenticated" && session?.user
      ? {
          name: session.user.name || serverUser?.name, // Fallback to serverUser if session.user.name is null
          email: session.user.email || serverUser?.email,
          image: session.user.image || serverUser?.image,
          id: session.user.backendUserId || serverUser?.id,
        }
      : serverUser || {}; // Fallback to serverUser or empty object

  if (status === "loading" && !displayUser.id) {
    return (
      <div className="h-10 w-10 rounded-full bg-gray-200 animate-pulse"></div>
    );
  }

  if (!displayUser.email) {
    // Only render if we have some user data
    return null;
  }

  const handleSignOut = async () => {
    logger.info("[UserAccountNav] Initiating sign out.");
    const currentBackendUserId = session?.user?.backendUserId;

    try {
      const IS_DEV = process.env.NODE_ENV === "development";
      const PROD_API_URL =
        process.env.NEXT_PUBLIC_API_BASE_URL_PROD ||
        "http://localhost:3001/api";
      const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

      // 1. Call backend logout (this should clear HttpOnly backend cookies and blacklist token)
      // The backend logout doesn't strictly need the token if session is managed by cookies,
      // but authenticateTokenMiddleware will run first, use the token, and add its JTI to req.user.
      if (currentBackendUserId) {
        // Only if there's a backend session we know of
        const response = await fetch(`${API_BASE_URL}/auth/logout`, {
          method: "POST",
          credentials: "include",
        });
        if (!response.ok) {
          logger.warn(
            `[UserAccountNav] Backend logout call failed or user was already logged out from backend. Status: ${response.status}`
          );
          // Proceed with frontend logout regardless
        } else {
          logger.info("[UserAccountNav] Backend logout call successful.");
        }
      }
    } catch (error) {
      logger.error(
        "[UserAccountNav] Error during backend logout call:",
        error instanceof Error ? error : String(error)
      );
      // Proceed with frontend logout regardless
    }

    // 2. Clear frontend state
    try {
      localStorage.clear();
      sessionStorage.clear();
      logger.info("[UserAccountNav] localStorage and sessionStorage cleared.");

      // Invalidate all SWR caches to ensure no stale data
      // This is a global way; more targeted mutations can be used if keys are known
      await mutate(() => true, undefined, { revalidate: false });
      logger.info("[UserAccountNav] SWR cache cleared globally.");

      // Reset backend session readiness context
      setBackendSessionReady(false, null);
    } catch (e) {
      logger.error(
        "[UserAccountNav] Error clearing local storage or SWR cache:",
        e instanceof Error ? e : String(e)
      );
    }

    // 3. Sign out from NextAuth (this clears NextAuth specific cookies)
    await signOut({
      callbackUrl: "/", // Redirect to home page after sign out
      redirect: true,
    });
    logger.info("[UserAccountNav] NextAuth signOut initiated.");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative h-10 w-10 rounded-full"
          aria-label="User account menu"
        >
          <Avatar className="h-10 w-10">
            <AvatarImage
              src={displayUser.image || ""}
              alt={displayUser.name || "User avatar"}
            />
            <AvatarFallback>
              {(
                displayUser.name?.charAt(0) ||
                displayUser.email?.charAt(0) ||
                "U"
              ).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none truncate">
              {displayUser.name || "User"}
            </p>
            <p className="text-xs leading-none text-muted-foreground truncate">
              {displayUser.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/profile" className="flex items-center w-full">
            <UserIcon className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="flex items-center text-red-600 focus:text-red-600 w-full cursor-pointer"
          onClick={handleSignOut}
          aria-label="Sign out"
        >
          <ArrowRightOnRectangleIcon className="mr-2 h-4 w-4" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
