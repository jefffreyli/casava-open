import { NextResponse } from "next/server";

export function middleware() {
  // Add your middleware logic here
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
