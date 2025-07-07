"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { PhoneVerification } from "@/components/verification/PhoneVerification";
import { VerifiedBadge } from "@/components/verification/VerifiedBadge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Shield, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { User } from "@/types/user";

export default function VerificationPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | undefined>();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/signin");
    }
  }, [status, router]);

  useEffect(() => {
    if (session?.user) {
      setCurrentUser({
        id: session.user.id || "",
        email: session.user.email || "",
        name: session.user.name || "",
        image: session.user.image || "",
        phoneNumber: session.user.phoneNumber,
        phoneVerified: session.user.phoneVerified || false,
        isVerified: session.user.isVerified || false,
      });
    }
  }, [session]);

  const handleVerificationComplete = async (updatedUser: User) => {
    setCurrentUser(updatedUser);
    // Update the session with new verification status
    await update({
      ...session,
      user: {
        ...session?.user,
        phoneNumber: updatedUser.phoneNumber,
        phoneVerified: updatedUser.phoneVerified,
        isVerified: updatedUser.isVerified,
      },
    });
  };

  if (status === "loading") {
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
        <div className="flex items-center gap-3 mb-2">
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
