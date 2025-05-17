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
import { User, LogOut } from "lucide-react";
import logger from "@/utils/logger";

interface ServerSideUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface UserAccountNavProps {
  serverUser: ServerSideUser;
}

export function UserAccountNav({ serverUser }: UserAccountNavProps) {
  const { data: session, status } = useSession();

  const displayUser =
    status === "authenticated" && session?.user
      ? {
          name: session.user.name || serverUser.name,
          email: session.user.email || serverUser.email,
          image: session.user.image || serverUser.image,
        }
      : serverUser;

  if (status === "loading" && !serverUser.id) {
    return (
      <div className="h-10 w-10 rounded-full bg-gray-200 animate-pulse"></div>
    );
  }

  if (!displayUser.email) {
    return null;
  }

  const handleSignOut = async () => {
    logger.info("[UserAccountNav] Initiating sign out.");

    try {
      const IS_DEV = process.env.NODE_ENV === "development";
      const PROD_API_URL =
        process.env.NEXT_PUBLIC_API_BASE_URL_PROD ||
        "http://localhost:3001/api";
      const API_BASE_URL = IS_DEV ? "/api/backend" : PROD_API_URL;

      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include", // ensure cookies are sent
      });
      logger.info("[UserAccountNav] Backend logout call successful.");
    } catch (error) {
      logger.error("[UserAccountNav] Error calling backend logout:", error);
    }
    // Then sign out from NextAuth
    await signOut({ callbackUrl: "/" });
    logger.info("[UserAccountNav] NextAuth signOut complete.");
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
            {/* NextAuth session.user.image is usually preferred as it comes from the provider */}
            <AvatarImage
              src={displayUser.image || ""}
              alt={displayUser.name || "User"}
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
            <p className="text-sm font-medium leading-none">
              {displayUser.name || "User"}
            </p>
            <p className="text-xs leading-none text-muted-foreground">
              {displayUser.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center w-full">
            <User className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem> */}
        <DropdownMenuItem
          className="flex items-center text-red-600 focus:text-red-600 w-full cursor-pointer"
          onClick={handleSignOut}
          aria-label="Sign out"
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
