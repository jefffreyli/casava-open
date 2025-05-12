import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Local variable for testing auth state
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async jwt({ token, account, user }) {
      // Added 'user' parameter here
      // Persist the OAuth access_token to the token right after signin
      if (account) {
        token.accessToken = account.access_token;
        token.idToken = account.id_token;
      }
      // If it's a new sign-in with OAuth, the 'user' object from the provider is available here
      // This is a good place to create or link the user in the db
      if (account && user) {
        // 'user' is available on initial OAuth sign-in
        // TODO: Add logic here to create user in your DB if they don't exist
      }
      return token;
    },
    async session({ session, token }) {
      // Send properties to the client
      session.accessToken = token.accessToken as string | undefined;
      session.idToken = token.idToken as string | undefined;
      // session.user.id = token.db_id; // If you added your DB CUID to the token
      return session;
    },
    // Might also consider using the `signIn` callback for more direct control
    // async signIn({ user, account, profile, email, credentials }) {
    //   if (account?.provider === "google") {
    //     // Call your backend to create/update user in DB here
    //     // const dbUser = await findOrCreateUser({ email: user.email, name: user.name, ... });
    //     // if (!dbUser) return false; // Prevent sign-in if DB operation fails
    //   }
    //   return true; // Continue with sign-in
    // }
  },
  // Optional: events for sign-in
  // events: {
  //   async signIn(message) {
  //     if (message.isNewUser) {
  //       // Call your backend to create the user in your DB
  //       // await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/users`, {
  //       //   method: 'POST',
  //       //   headers: { 'Content-Type': 'application/json' },
  //       //   body: JSON.stringify({ email: message.user.email, name: message.user.name }),
  //       // });
  //     }
  //   }
  // }
});
