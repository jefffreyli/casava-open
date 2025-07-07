// frontend/src/app/signin/page.tsx
"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import logger from "@/utils/logger";
import { useAuth } from "@/contexts/NeonAuthContext";

// Separate component that uses useSearchParams
function SignInForm() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, status } = useAuth();

  function handleSignIn() {
    setIsLoading(true);
    sessionStorage.setItem(
      "oauth_redirect_url",
      searchParams.get("callbackUrl") || "/explore"
    );
    login();
  }

  return (
    <Card className="border-0">
      <CardContent className="space-y-4">
        <Button
          variant="outline"
          className="w-full h-12 text-base bg-white border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          onClick={handleSignIn}
          disabled={isLoading}
          aria-busy={isLoading}
        >
          {isLoading ? (
            <div className="flex items-center justify-center space-x-2">
              <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Signing in...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center space-x-3">
              <Image
                src="/logos/google.png"
                alt="Google"
                width={24}
                height={24}
              />
              <span>Continue with Google</span>
            </div>
          )}
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-2 text-gray-500">
              Don&apos;t have an account?
            </span>
          </div>
        </div>

        <div className="flex justify-center items-center text-blue-600">
          <Link href="/signup">Create an account</Link>
        </div>
      </CardContent>
    </Card>
  );
}

// Loading fallback component
function SignInFormFallback() {
  return (
    <Card className="border-0">
      <CardContent className="space-y-4">
        <div className="w-full h-12 bg-gray-200 animate-pulse rounded-md" />
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-2 text-gray-500">
              Don&apos;t have an account?
            </span>
          </div>
        </div>
        <div className="flex justify-center items-center text-blue-600">
          <Link href="/signup">Create an account</Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SignInPage() {
  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-blue-50 overflow-hidden">
      <div className="w-full max-w-md space-y-8 px-4">
        <div className="text-center">
          <h1 className="text-3xl tracking-tight text-gray-900">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Sign in to your account to continue
          </p>
        </div>

        <Suspense fallback={<SignInFormFallback />}>
          <SignInForm />
        </Suspense>

        <div className="text-center text-xs text-gray-500">
          By signing in, you agree to our{" "}
          <Link href="/terms" className="text-primary hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
