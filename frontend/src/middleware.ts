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
  const protectedRoutes = ["/explore", "/signin", "/signup"];
  if (enableProtectedRoutes && protectedRoutes.includes(pathname)) {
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
    "/((?!_next|_static|_vercel|favicon.svg|robots.txt).*)",
  ],
};
