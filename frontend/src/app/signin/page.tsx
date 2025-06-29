// frontend/src/app/signin/page.tsx
"use client";

import { useState, Suspense } from "react";
import { signIn, SignInResponse } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import logger from "@/utils/logger";

// Separate component that uses useSearchParams
function SignInForm() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  async function handleSignIn(provider: string) {
    setIsLoading(true);
    logger.info(`[SignInPage] Attempting sign-in with provider: ${provider}`);
    try {
      const callbackUrl = searchParams.get("callbackUrl") || "/explore";
      const errorParam = searchParams.get("error");

      if (errorParam) {
        logger.warn(
          `[SignInPage] Previous sign-in error detected: ${errorParam}. Redirecting to /explore after attempt.`
        );
        toast.error(
          `Sign-in failed previously: ${errorParam}. Please try again.`
        );
      }

      const result = (await signIn(provider, {
        callbackUrl: callbackUrl,
        redirect: false,
      })) as SignInResponse;

      if (result?.error) {
        logger.error(
          `[SignInPage] NextAuth signIn returned an error for provider ${provider}:`,
          result.error
        );
        toast.error(result.error || "Sign-in failed. Please try again.");
        setIsLoading(false);
      } else if (result?.ok && result.url) {
        logger.info(
          `[SignInPage] Sign-in with ${provider} successful (redirect:false), navigating to ${result.url}`
        );
        router.push(result.url);
      } else if (!result?.ok && !result?.error) {
        logger.info(
          `[SignInPage] signIn call for ${provider} completed without explicit error or ok (likely redirecting). Result:`,
          result
        );
      }
    } catch (error: unknown) {
      logger.error(`[SignInPage] Exception during sign-in with ${provider}:`, {
        message: (error as Error)?.message,
        stack: (error as Error)?.stack,
      });
      toast.error("An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <Card className="border-0">
      <CardContent className="space-y-4">
        <Button
          variant="outline"
          className="w-full h-12 text-base bg-white border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors"
          onClick={() => handleSignIn("google")}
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

        <div className="flex justify-center items-center text-orange-600">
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
        <div className="flex justify-center items-center text-orange-600">
          <Link href="/signup">Create an account</Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-white to-orange-50 p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="inline-block mb-8">
            <Image
              src="/casava.svg"
              alt="Casava Logo"
              width={100}
              height={30}
            />
          </Link>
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
