import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/auth";

// Define the extended user type with hasOnboarded property
interface ExtendedUser {
  hasOnboarded?: boolean;
  [key: string]: unknown;
  // TODO: fix this
}

export async function middleware(request: NextRequest) {
  const session = await auth();
  const { pathname } = request.nextUrl;

  // Handle API routes - since we don't have auth yet, allow API access
  // but in the future, we'd add authentication checks here, or preferably in the node backend
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // For all public assets and Next.js internal routes, allow access
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/public") ||
    pathname.includes(".") // Files like favicon.ico, etc.
  ) {
    return NextResponse.next();
  }

  // Allow access to public routes
  if (pathname === "/" || pathname === "/signin" || pathname === "/signup") {
    return NextResponse.next();
  }

  // If user is not authenticated, redirect to signin
  if (!session) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  // Check if user has completed onboarding
  // Test variable for DB. 
  const hasOnboarded = (session.user as ExtendedUser)?.hasOnboarded || false;

  // If user hasn't onboarded and is not already on the onboarding page,
  // redirect to onboarding
  if (!hasOnboarded && pathname !== "/onboarding") {
    return NextResponse.redirect(new URL("/onboarding", request.url));
  }

  // If user has onboarded and tries to access onboarding page,
  // redirect to explore
  if (hasOnboarded && pathname === "/onboarding") {
    return NextResponse.redirect(new URL("/explore", request.url));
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
    "/((?!_next|_static|_vercel|favicon.ico|robots.txt).*)",
  ],
};
