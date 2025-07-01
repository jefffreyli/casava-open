"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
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
  ArrowRightStartOnRectangleIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  BoltIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import Image from "next/image";

export function Header() {
  const { data: session } = useSession();
  const user = session?.user;
  const pathname = usePathname();

  // Check if we're on privacy or terms pages
  const isLegalPage = pathname === "/privacy" || pathname === "/terms";

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between">
        {/* Left section with logo */}
        <div className="flex items-center">
          <Link href={user ? "/explore" : "/"} className="flex items-center">
            <Image src="/casava.svg" alt="Logo" width={110} height={110} />
          </Link>
        </div>

        {!isLegalPage && (
          <div className="flex items-center space-x-3">
            {/* Navigation Links - Only show when user is signed in */}
            {user && (
              <div className="flex items-center space-x-3">
                <Link
                  href="/explore"
                  className="h-10 w-10 rounded-full bg-green-100 text-green-600 flex items-center justify-center hover:bg-green-200 transition-colors"
                  aria-label="Explore"
                >
                  <MagnifyingGlassIcon className="h-5 w-5" />
                </Link>
                <Link
                  href="/feeds"
                  className="h-10 w-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center hover:bg-blue-200 transition-colors"
                  aria-label="Your Locations"
                >
                  <MapPinIcon className="h-5 w-5" />
                </Link>

                {/* Personal Sublet Assistant */}
                <Link
                  href="/assistant/preferences"
                  className="h-10 w-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center hover:bg-purple-200 transition-colors"
                  aria-label="Your Personal Sublet Assistant"
                  title="Your Personal Sublet Assistant"
                >
                  <BoltIcon className="h-5 w-5" />
                </Link>

                {/* List Your Space Button */}
                <Link href="/list-sublet">
                  <Button
                    size="sm"
                    className="bg-primary text-white hover:bg-[#B53D04] font-semibold px-4"
                  >
                    <PlusIcon className="h-4 w-4 mr-2" />
                    List Your Space
                  </Button>
                </Link>
              </div>
            )}

            {/* Profile link */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-10 w-10 rounded-full"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarImage
                        src={user.image || ""}
                        alt={user.name || ""}
                      />
                      <AvatarFallback>
                        {user.name?.charAt(0) || user.email?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {user.name}
                      </p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile" className="flex items-center">
                      <UserIcon className="mr-2 h-4 w-4" />
                      <span>Profile</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="flex items-center text-red-600 focus:text-red-600"
                    onClick={async () => {
                      try {
                        const IS_DEV = process.env.NODE_ENV === "development";
                        const PROD_API_URL =
                          process.env.NEXT_PUBLIC_API_BASE_URL_PROD ||
                          "http://localhost:3001/api";
                        const API_BASE_URL = IS_DEV
                          ? "/api/backend"
                          : PROD_API_URL;

                        // Call backend logout first
                        const response = await fetch(
                          `${API_BASE_URL}/auth/logout`,
                          {
                            method: "POST",
                            credentials: "include",
                          }
                        );

                        if (!response.ok) {
                          throw new Error(
                            `Backend logout failed with status: ${response.status}`
                          );
                        }

                        // Clear any local storage items
                        localStorage.clear();
                        sessionStorage.clear();

                        // Then sign out from NextAuth
                        await signOut({
                          callbackUrl: "/",
                          redirect: true,
                        });
                      } catch (error) {
                        console.error("Error during sign out:", error);
                        // Even if there's an error, try to sign out from NextAuth
                        await signOut({
                          callbackUrl: "/",
                          redirect: true,
                        });
                      }
                    }}
                  >
                    <ArrowRightStartOnRectangleIcon className="mr-2 h-4 w-4" />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="font-semibold text-primary border-primary"
                >
                  <Link href="/signin">Sign In</Link>
                </Button>
                <Button
                  size="sm"
                  className="font-semibold bg-primary text-white hover:bg-[#B53D04]"
                >
                  <Link href="/signup">Sign Up</Link>
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
