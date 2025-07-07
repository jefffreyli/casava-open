"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneVerification } from "@/components/verification/PhoneVerification";
import { VerifiedBadge } from "@/components/verification/VerifiedBadge";
import { Shield } from "lucide-react";
import { User, VerificationStatus } from "@/types/user";
import { useAuth } from "@/contexts/NeonAuthContext";
import { verificationApiClient } from "@/lib/verification-api-client";

export default function VerificationPage() {
  const { status, refresh } = useAuth();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | undefined>();
  const [loading, setLoading] = useState<boolean>(true);

  // Redirect unauthenticated users to sign-in page
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/signin");
    }
  }, [status, router]);

  // Fetch verification status for authenticated users
  useEffect(() => {
    const fetchVerificationStatus = async () => {
      if (status !== "authenticated") return;
      try {
        const res = await verificationApiClient.getVerificationStatus();
        if (res.success && res.data) {
          const data: VerificationStatus = res.data;
          setCurrentUser({
            id: "", // Backend does not return user ID in this endpoint
            phoneNumber: data.phoneNumber,
            phoneVerified: data.phoneVerified,
            isVerified: data.isVerified,
          } as User);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchVerificationStatus();
  }, [status]);

  const handleVerificationComplete = async (updatedUser: User) => {
    setCurrentUser(updatedUser);
    // Refresh auth context so other components get updated user data
    await refresh();
  };

  if (loading || status === "loading") {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">Loading...</div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-2 flex items-center gap-3">
          <Shield className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold">Account Verification</h1>
          <VerifiedBadge
            isVerified={currentUser?.isVerified || false}
            size="lg"
          />
        </div>

        <p className="text-gray-600">
          Verify your phone number to get a verified badge and increase trust
          with other users.
        </p>
      </div>

      {/* Verification Component */}
      <PhoneVerification
        user={currentUser}
        onVerificationComplete={handleVerificationComplete}
      />
    </div>
  );
}
