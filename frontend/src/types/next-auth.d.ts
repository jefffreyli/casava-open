import "next-auth";

export interface ExtendedUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}

declare module "next-auth" {
  interface Session {
    user: ExtendedUser;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    idToken?: string;
  }
}
