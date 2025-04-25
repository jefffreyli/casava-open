import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    return NextResponse.next();
  }

  // Handle API routes - since we don't have auth yet, allow API access
  // but in the future, we'd add authentication checks here, or preferably in the node backend
  if (request.nextUrl.pathname.startsWith("/api")) {
    // API routes are handled individually with their own protection
    // add authentication checks here later when you implement auth
    return NextResponse.next();
  }

  // For all public assets and Next.js internal routes, allow access
  if (
    request.nextUrl.pathname.startsWith("/_next") ||
    request.nextUrl.pathname.startsWith("/public") ||
    request.nextUrl.pathname.includes(".") // Files like favicon.ico, etc.
  ) {
    return NextResponse.next();
  }

  // Redirect all other routes to the homepage
  const protectPages = false;
  if (protectPages) {
    return NextResponse.redirect(new URL("/", request.url));
  }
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
