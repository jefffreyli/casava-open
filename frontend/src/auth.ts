// frontend/src/auth.ts
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";
import { Session } from "next-auth";

interface ExtendedUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}

interface ExtendedSession extends Session {
  user: ExtendedUser;
}

const prisma = new PrismaClient();

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      // user.id from PrismaAdapter (if user object is passed) is your DB CUID
      // token.sub is automatically set to user.id by adapter during sign in
      if (user?.id) {
        // user might not always be present here after initial sign-in
        token.sub = user.id;
      }
      if (user?.email) {
        // user might not always be present
        token.email = user.email;
      }
      // If 'user' is not available, but token.sub is (from previous session), keep it.
      // The adapter ensures token.sub is populated correctly on sign-in.
      return token;
    },
    async session({ session, token }): Promise<ExtendedSession> {
      if (token.sub && session.user) {
        (session.user as ExtendedUser).id = token.sub; // Expose CUID in session for OAuth flow
      }
      if (token.email && session.user) {
        session.user.email = token.email as string;
      }
      return session as ExtendedSession;
    },
  },
});
