"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Phone, Shield } from "lucide-react";
import { verificationApiClient } from "@/lib/verification-api-client";
import { User } from "@/types/user";
import { toast } from "sonner";

interface PhoneVerificationProps {
  user?: User;
  onVerificationComplete?: (user: User) => void;
}

// Helper function to format phone number to E.164 format
const formatPhoneNumber = (phoneNumber: string): string => {
  // Remove all non-digit characters
  const digitsOnly = phoneNumber.replace(/\D/g, "");

  // If it starts with 1 and has 11 digits, assume it's a US number
  if (digitsOnly.length === 11 && digitsOnly.startsWith("1")) {
    return `+${digitsOnly}`;
  }

  // If it has 10 digits, assume it's a US number without country code
  if (digitsOnly.length === 10) {
    return `+1${digitsOnly}`;
  }

  // If it already starts with +, keep as is
  if (phoneNumber.startsWith("+")) {
    return phoneNumber;
  }

  // Default: add + prefix
  return `+${digitsOnly}`;
};

// Helper function to validate phone number format
const validatePhoneNumber = (phoneNumber: string): boolean => {
  const formatted = formatPhoneNumber(phoneNumber);
  // E.164 format: + followed by 1-15 digits
  const e164Regex = /^\+[1-9]\d{1,14}$/;
  return e164Regex.test(formatted);
};

// Helper function to display phone number in a user-friendly format
const displayPhoneNumber = (phoneNumber: string): string => {
  if (phoneNumber.startsWith("+1") && phoneNumber.length === 12) {
    // Format US numbers as +1 (XXX) XXX-XXXX
    const digits = phoneNumber.slice(2);
    return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(
      6
    )}`;
  }
  return phoneNumber; // Return as-is for other formats
};

export const PhoneVerification: React.FC<PhoneVerificationProps> = ({
  user,
  onVerificationComplete,
}) => {
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Validate phone number format
      if (!validatePhoneNumber(phoneNumber)) {
        setError(
          "Please enter a valid phone number (e.g., +1234567890 or 1234567890)"
        );
        setLoading(false);
        return;
      }

      // Format phone number to E.164 format
      const formattedPhoneNumber = formatPhoneNumber(phoneNumber);

      const result = await verificationApiClient.sendVerificationCode({
        phoneNumber: formattedPhoneNumber,
      });

      if (result.success) {
        // Update the phone number state with the formatted version
        setPhoneNumber(formattedPhoneNumber);
        setStep("code");
        toast.success("Verification code sent! Check your SMS.");
      } else {
        setError(result.message);
      }
    } catch (error) {
      setError("Failed to send verification code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await verificationApiClient.verifyPhone({
        phoneNumber,
        code: verificationCode,
      });

      if (result.success && result.user) {
        toast.success("Phone number verified successfully!");
        onVerificationComplete?.(result.user);
        router.push("/explore");
      } else {
        setError(result.message);
      }
    } catch (error) {
      setError("Failed to verify code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToPhone = () => {
    setStep("phone");
    setVerificationCode("");
    setError("");
  };

  // If user is already verified, show verified status
  if (user?.isVerified) {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <CheckCircle className="h-6 w-6 text-green-600" />
          </div>
          <CardTitle className="text-green-700">Verified Account</CardTitle>
          <CardDescription>
            Your phone number ({user.phoneNumber}) is verified
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Card className="w-full max-w-md mx-auto px-10 py-20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
            {step === "phone" ? (
              <Phone className="h-6 w-6 text-blue-600" />
            ) : (
              <Shield className="h-6 w-6 text-blue-600" />
            )}
          </div>
          <CardTitle>
            {step === "phone" ? "Verify Your Phone" : "Enter Verification Code"}
          </CardTitle>
          <CardDescription>
            {step === "phone"
              ? "Get a verified badge by confirming your phone number"
              : `We sent a code to ${displayPhoneNumber(phoneNumber)}`}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {step === "phone" ? (
            <form onSubmit={handleSendCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  placeholder="1234567890"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  required
                  disabled={loading}
                  className={
                    phoneNumber && !validatePhoneNumber(phoneNumber)
                      ? "border-red-500 focus:border-red-500"
                      : ""
                  }
                />
                <div className="space-y-1">
                  {phoneNumber && !validatePhoneNumber(phoneNumber) && (
                    <p className="text-sm text-red-500">
                      Please enter a valid phone number
                    </p>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={
                  loading || !phoneNumber || !validatePhoneNumber(phoneNumber)
                }
              >
                {loading ? "Sending..." : "Send Verification Code"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="verificationCode">Verification Code</Label>
                <Input
                  id="verificationCode"
                  type="text"
                  placeholder="123456"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  required
                  disabled={loading}
                  maxLength={6}
                />
                <p className="text-sm text-gray-500">
                  Enter the 6-digit code from your SMS
                </p>
              </div>

              <div className="space-y-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || verificationCode.length !== 6}
                >
                  {loading ? "Verifying..." : "Verify Phone Number"}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleBackToPhone}
                  disabled={loading}
                >
                  Change Phone Number
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
