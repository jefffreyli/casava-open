"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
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
  MagnifyingGlassIcon,
  SparklesIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";

export function Navbar() {
  const { data: session } = useSession();
  const user = session?.user;
  const pathname = usePathname();
  const isLegalPage = pathname === "/privacy" || pathname === "/terms";
  const isLandingPage = pathname === "/";

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-sm border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-6 h-16">
        <div className="flex items-center justify-between h-full">
          {/* Logo and Navigation Links grouped together */}
          <div className="flex items-center space-x-8">
            <Link href={user ? "/explore" : "/"} className="flex items-center">
              <Image
                src="/casavalogo.svg"
                alt="Casava"
                width={0}
                height={0}
                className="h-6 w-auto mb-1"
              />
            </Link>

            {isLandingPage && (
              <div className="hidden md:flex items-center space-x-6 pl-4">
                <Link
                  href="#how-it-works"
                  className="text-gray-700 hover:text-primary text-sm font-medium transition-colors"
                >
                  How It Works
                </Link>
                <Link
                  href="#pricing"
                  className="text-gray-700 hover:text-primary text-sm font-medium transition-colors"
                >
                  Pricing
                </Link>
                <Link
                  href="#demo-section"
                  className="text-gray-700 hover:text-primary text-sm font-medium transition-colors"
                >
                  Demo
                </Link>
              </div>
            )}

            {/* Navigation Links - Show different links based on auth state */}
            {!isLegalPage && !isLandingPage && (
              <div className="hidden md:flex items-center space-x-8">
                {user ? (
                  <>
                    <Link
                      href="/explore"
                      className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors flex items-center gap-2"
                    >
                      <MagnifyingGlassIcon className="h-4 w-4" />
                      Explore
                    </Link>
                    <Link
                      href="/assistant"
                      className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors flex items-center gap-2"
                    >
                      <SparklesIcon className="h-4 w-4" />
                      Assistant
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/explore"
                      className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors"
                    >
                      Explore
                    </Link>
                    <Link
                      href="/pricing"
                      className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors"
                    >
                      Pricing
                    </Link>
                  </>
                )}
                <Link
                  href="/list-sublet"
                  className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors flex items-center gap-2"
                >
                  {user && <PlusIcon className="h-4 w-4" />}
                  List Your Space
                </Link>
              </div>
            )}
          </div>

          {/* Auth Buttons/Profile */}
          {!isLegalPage && (
            <div className="flex items-center space-x-4">
              {isLandingPage ? (
                <>
                  <Link href="/signin">
                    <p className="font-medium text-gray-800 text-sm">Sign In</p>
                  </Link>
                  <Link href="/signup">
                    <Button
                      size="sm"
                      className="font-medium bg-[#0063E0] hover:bg-[#0086FB]"
                    >
                      Sign Up
                    </Button>
                  </Link>
                </>
              ) : user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="relative h-8 w-8 rounded-full"
                    >
                      <Avatar className="h-8 w-8">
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
                  <Link href="/signin">
                    <p className="font-medium text-gray-800 text-sm">Sign In</p>
                  </Link>
                  <Link href="/signup">
                    <Button
                      size="sm"
                      className="font-medium bg-[#0063E0] hover:bg-[#0086FB]"
                    >
                      Sign Up
                    </Button>
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
