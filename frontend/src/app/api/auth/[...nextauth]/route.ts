// frontend/src/app/api/auth/[...nextauth]/route.ts
import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import type {
  NextAuthConfig,
  Account,
  Profile,
  User as NextAuthUser,
  Session,
} from "next-auth";
import type { AdapterUser } from "next-auth/adapters";
import type { JWT } from "next-auth/jwt";
import logger from "@/utils/logger";

const BACKEND_API_URL_FOR_NEXTAUTH =
  process.env.BACKEND_INTERNAL_URL || "http://localhost:3001/api";

// Extend JWT and Session types to include your backend tokens and backendUserId
declare module "next-auth/jwt" {
  interface JWT {
    backendAccessToken?: string;
    backendRefreshToken?: string;
    backendUserId?: string; // Store backend's CUID
  }
}

declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      backendUserId?: string;
      email?: string;
      name?: string;
      image?: string;
    };
    backendAccessToken?: string;
    backendRefreshToken?: string;
  }
  interface User {
    backendUserId?: string;
    backendAccessToken?: string;
    backendRefreshToken?: string;
  }
}

export const authOptions: NextAuthConfig = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  callbacks: {
    async signIn(params: {
      user: NextAuthUser | AdapterUser;
      account?: Account | null;
      profile?: Profile;
    }) {
      const { user, account, profile } = params;
      logger.info("[NextAuth signInCB] Triggered", {
        userEmail: user.email,
        provider: account?.provider,
      });

      if (
        account?.provider === "google" &&
        profile?.email &&
        account.providerAccountId
      ) {
        try {
          const backendPayload = {
            email: profile.email,
            name: profile.name || user.name,
            image: (profile as any).picture || user.image,
            provider: account.provider, // Send the provider name
            providerAccountId: account.providerAccountId, // Use the stable ID from the account object
          };

          logger.info(
            "[NextAuth signInCB] Sending payload to backend /auth/handle-social-login:",
            backendPayload
          );

          const backendResponse = await fetch(
            `${BACKEND_API_URL_FOR_NEXTAUTH}/auth/handle-social-login`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(backendPayload),
            }
          );

          if (!backendResponse.ok) {
            const errorData = await backendResponse
              .json()
              .catch(() => ({ message: "Backend user handling failed" }));
            logger.error(
              "[NextAuth signInCB] Backend /auth/handle-social-login failed:",
              { status: backendResponse.status, errorData }
            );
            return false; // Prevent NextAuth sign-in
          }

          const backendData = await backendResponse.json();
          logger.info(
            `[NextAuth signInCB] Backend user processed. User ID: ${backendData.user?.id}, Tokens received.`
          );

          // Attach backend data to the NextAuth user object to pass to JWT callback
          if (backendData.user?.id)
            (user as any).backendUserId = backendData.user.id;
          if (backendData.backendAccessToken)
            (user as any).backendAccessToken = backendData.backendAccessToken;
          if (backendData.backendRefreshToken)
            (user as any).backendRefreshToken = backendData.backendRefreshToken;

          return true; // Proceed with NextAuth sign-in
        } catch (error: any) {
          logger.error(
            "[NextAuth signInCB] Error calling backend /auth/handle-social-login:",
            error
          );
          return false; // Prevent NextAuth sign-in
        }
      }
      // If not Google provider or missing info, allow other sign-in types or scenarios
      // For example, if you add credentials provider, this part might be different.
      if (account?.provider !== "google") {
        logger.info(
          `[NextAuth signInCB] Proceeding for non-Google provider: ${account?.provider}`
        );
        return true;
      }

      logger.warn(
        "[NextAuth signInCB] Conditions for backend sync not met, but proceeding with NextAuth sign-in based on provider if not Google."
      );
      return true; // Fallback, adjust if other providers have different backend sync needs
    },

    async jwt({ token, user, account }) {
      // logger.debug("[NextAuth jwtCB] Called", { tokenHasUser: !!user, accountProvider: account?.provider });
      // `user` object is available on initial sign-in
      if (user) {
        // (user as any) to access custom properties set in signIn callback
        if ((user as any).backendUserId)
          token.backendUserId = (user as any).backendUserId;
        if ((user as any).backendAccessToken)
          token.backendAccessToken = (user as any).backendAccessToken;
        if ((user as any).backendRefreshToken)
          token.backendRefreshToken = (user as any).backendRefreshToken;
      }
      return token;
    },

    async session({ session, token }) {
      // logger.debug("[NextAuth sessionCB] Called", { sessionUser: session.user, tokenSub: token.sub });
      if (token.backendUserId && session.user) {
        session.user.backendUserId = token.backendUserId as string;
      }
      if (token.backendAccessToken) {
        session.backendAccessToken = token.backendAccessToken as string;
      }
      // If you stored other NextAuth user fields in token, pass them here
      if (token.sub && session.user) session.user.id = token.sub; // NextAuth's own user ID
      if (token.email && session.user) session.user.email = token.email;
      if (token.name && session.user) session.user.name = token.name;
      if (token.picture && session.user) session.user.image = token.picture;
      return session;
    },
  },
  pages: { signIn: "/signin" },
  debug: process.env.NODE_ENV === "development",
};

const { handlers, auth: authFunction } = NextAuth(authOptions);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const auth = authFunction;
