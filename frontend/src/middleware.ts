import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow API routes for waitlist functionality
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // Allow Next.js resources and static files
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/public") ||
    pathname.includes(".") // Files like favicon.ico, etc.
  ) {
    return NextResponse.next();
  }

  const enableProtectedRoutes = false;
  const protectedRoutes = ["/explore", "/onboarding", "/signin", "/signup"];
  if (enableProtectedRoutes && protectedRoutes.includes(pathname)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Check if user has completed onboarding
  const session = await auth();
  if (session?.user?.email) {
    try {
      const response = await fetch(
        "http://localhost:3001/api/user/checkOnboardingStatus"
      );

      if (response.ok) {
        const { hasOnboarded } = await response.json();

        // User has not onboarded yet, redirect to onboarding
        if (!hasOnboarded && pathname !== "/onboarding") {
          return NextResponse.redirect(new URL("/onboarding", request.url));
        }

        // User accesses /onboarding when onboarded already, redirect to explore
        if (hasOnboarded && pathname === "/onboarding") {
          return NextResponse.redirect(new URL("/explore", request.url));
        }
      }
    } catch (error) {
      console.error("Error checking onboarding status:", error);
    }
  }

  // For all other routes, allow access
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * 1. /_next (Next.js internals)
     * 2. /_static (static files)
     * 3. /_vercel (Vercel internals)
     * 4. /favicon.ico, /robots.txt (common static files)
     */
    "/((?!_next|_static|_vercel|favicon.svg|robots.txt).*)",
  ],
};
