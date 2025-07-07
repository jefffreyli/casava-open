"use client";

import { NeonAuthProvider } from "@/contexts/NeonAuthContext";
import { BackendSessionProvider } from "@/contexts/BackendSessionContext";
import { Toaster } from "@/components/ui/sonner";
// import { PostHogProvider } from "@/components/providers/PostHogProvider";
import { APIProvider } from "@vis.gl/react-google-maps";
import { Suspense } from "react";

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <APIProvider apiKey={process.env.NEXT_PUBLIC_Maps_API_KEY!}>
      {/* <PostHogProvider> */}
        <Suspense fallback={null}>
          <NeonAuthProvider>
            <BackendSessionProvider>
              {children}
              <Toaster />
            </BackendSessionProvider>
          </NeonAuthProvider>
        </Suspense>
      {/* </PostHogProvider> */}
    </APIProvider>
  );
}
