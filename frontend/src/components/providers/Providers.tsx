"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import { BackendSessionProvider } from "@/contexts/BackendSessionContext";
import { SessionManager } from "@/components/auth/session-manager";
import { Toaster } from "@/components/ui/sonner";
// import { PostHogProvider } from "@/components/providers/PostHogProvider";
import { APIProvider } from "@vis.gl/react-google-maps";

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <APIProvider apiKey={process.env.NEXT_PUBLIC_Maps_API_KEY!}>
      {/* <PostHogProvider> */}
        <NextAuthSessionProvider>
          <BackendSessionProvider>
            {children}
            <SessionManager />
            <Toaster />
          </BackendSessionProvider>
        </NextAuthSessionProvider>
      {/* </PostHogProvider> */}
    </APIProvider>
  );
}
