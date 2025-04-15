import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // Check if the request is for the /explore route
  if (request.nextUrl.pathname === "/explore" && false) {
    // For now, redirect all /explore requests to home
    // Later you can add authentication checks here
    return NextResponse.redirect(new URL("/", request.url));
  }
}

// Configure which routes use this middleware
export const config = {
  matcher: "/explore",
};
