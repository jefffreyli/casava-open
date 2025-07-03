"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ListSubletForm } from "@/components/list-sublet/ListSubletForm";

export default function ListSubletPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "loading") return; // Still loading

    if (!session) {
      // Store the current URL to redirect back after authentication
      const returnUrl = encodeURIComponent("/list-sublet");
      router.push(`/signin?callbackUrl=${returnUrl}`);
      return;
    }
  }, [session, status, router]);

  // Show loading while checking authentication
  if (status === "loading") {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header Skeleton */}
          <div className="animate-pulse mb-8">
            <div className="h-8 w-48 bg-gray-200 rounded-md"></div>
            <div className="h-4 w-72 bg-gray-200 rounded-md mt-3"></div>
          </div>

          {/* Form Sections Skeleton */}
          <div className="space-y-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-lg p-6 animate-pulse">
                <div className="h-6 w-32 bg-gray-200 rounded-md mb-4"></div>
                <div className="space-y-3">
                  <div className="h-10 bg-gray-200 rounded-md"></div>
                  <div className="h-10 bg-gray-200 rounded-md w-3/4"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Don't render the form until we confirm authentication
  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 text-center">
            <h1 className="text-4xl text-gray-800 mb-4">List Your Space</h1>
            <p className="text-lg text-gray-600">
              Fill out the details below to list your space and connect with
              potential renters.
            </p>
          </div>

          <ListSubletForm />
        </div>
      </div>
    </div>
  );
}
