"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { toast } from "sonner";

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { refresh } = useAuth();

  useEffect(() => {
    (async () => {
      // The refresh function now returns a boolean indicating success
      const success = await refresh();

      // Only redirect to a protected route if the backend handshake was successful
      if (success) {
        // Get the intended destination URL from session storage
        const redirectUrl = sessionStorage.getItem("oauth_redirect_url") || "/explore";
        sessionStorage.removeItem("oauth_redirect_url"); // Clean up
        router.replace(redirectUrl);
      } else {
        // If the handshake fails, redirect to the sign-in page with an error
        toast.error("Authentication failed. Please try again.");
        router.replace("/signin");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-600">Finalizing your session…</p>
    </div>
  );
}
