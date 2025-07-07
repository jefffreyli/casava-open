// frontend/src/types/next-auth.d.ts
import "next-auth";
import { DefaultSession, DefaultUser } from "next-auth";
import { JWT as NextAuthJWT } from "next-auth/jwt";

interface CustomUserProperties {
  id: string; // This will be your backend's database User CUID
  phoneNumber?: string;
  phoneVerified?: boolean;
  isVerified?: boolean;
  // Add other custom properties if your backend returns them and you want them in NextAuth session
  // role?: string;
}

// Extend the default User type that NextAuth uses internally
export interface ExtendedNextAuthUser
  extends DefaultUser,
    CustomUserProperties {}

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: ExtendedNextAuthUser; // Use the extended user type in the session
    error?: string;
  }

  // This is the User object shape expected by callbacks like signIn, jwt, etc.
  // when initially processing the user (e.g., from OAuth profile)
  interface User extends DefaultUser {
    // It will initially have OAuth profile data.
    // We can augment it with dbUserId in signIn callback after backend call.
    dbUserId?: string; // Temporary property to pass db CUID to jwt callback
  }
}

declare module "next-auth/jwt" {
  interface JWT extends NextAuthJWT {
    userId?: string; // This will store your backend's database User CUID
    // role?: string;
    // googleAccessToken?: string; // If you need to store Google's access token
  }
}
