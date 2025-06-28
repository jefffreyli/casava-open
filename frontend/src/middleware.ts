import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Protected routes that require authentication
const protectedRoutes = [
  '/profile',
  '/feeds', 
  '/explore',
  '/saved',
  '/assistant/preferences',
  '/assistant/results'
];

// Routes that should redirect to /explore if user is already authenticated
const authRoutes = ['/signin', '/signup'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secret = process.env.NEXTAUTH_SECRET;

  // Check if the current path is protected
  const isProtectedRoute = protectedRoutes.some(route => 
    pathname.startsWith(route)
  );

  // Check if the current path is an auth route
  const isAuthRoute = authRoutes.includes(pathname);

  try {
    // Get the NextAuth JWT token
    const nextAuthToken = await getToken({ req: request, secret });
    const backendAccessToken = nextAuthToken?.backendAccessToken as string | undefined;

    // Handle auth routes (signin/signup)
    if (isAuthRoute) {
      if (backendAccessToken) {
        // User is already signed in, redirect to /explore
        const url = request.nextUrl.clone();
        url.pathname = "/explore";
        return NextResponse.redirect(url);
      }
      // Not signed in, allow access to auth pages
      return NextResponse.next();
    }

    // Handle protected routes
    if (isProtectedRoute) {
      if (!backendAccessToken) {
        // No token, redirect to sign-in
        const url = request.nextUrl.clone();
        url.pathname = '/signin';
        url.searchParams.set('callbackUrl', request.nextUrl.pathname);
        return NextResponse.redirect(url);
      }

      // For now, we'll trust the NextAuth session validation
      // The backend JWT is using RS256 which requires the public key
      // In production, you would:
      // 1. Share the public key via environment variable
      // 2. Use importSPKI to load the public key
      // 3. Verify with jwtVerify(backendAccessToken, publicKey, { issuer, audience })
      
      // Since we have a valid backendAccessToken from NextAuth session,
      // and NextAuth already validated the session, we can proceed
      return NextResponse.next();
    }

    // For all other routes, continue normally
    return NextResponse.next();

  } catch (error) {
    console.error('[Middleware] Error in auth middleware:', error);
    
    // On error for protected routes, redirect to sign-in
    if (isProtectedRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/signin';
      url.searchParams.set('callbackUrl', request.nextUrl.pathname);
      return NextResponse.redirect(url);
    }
    
    // For non-protected routes, continue
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * 1. /_next (Next.js internals)
     * 2. /_static (static files)
     * 3. /_vercel (Vercel internals)
     * 4. /favicon.ico, /robots.txt (common static files)
     * 5. /api routes (they have their own auth)
     */
    "/((?!_next|_static|_vercel|favicon.svg|robots.txt|api).*)",
  ],
};
