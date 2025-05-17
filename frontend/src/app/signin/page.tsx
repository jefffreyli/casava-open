// frontend/src/app/signin/page.tsx
"use client";

import { useState } from "react";
import { signIn, SignInResponse } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Toaster, toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import logger from "@/utils/logger";

export default function SignInPage() {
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

      // Using redirect: true simplifies the client-side logic, NextAuth handles the flow.
      // The backend communication happens within NextAuth's server-side callbacks.
      const result = (await signIn(provider, {
        callbackUrl: callbackUrl,
        redirect: false,
      })) as SignInResponse;

      // If signIn is called with redirect: false, you need to handle the result here.
      // If signIn is called with redirect: true (or default), this part might not be reached if successful.
      if (result?.error) {
        logger.error(
          `[SignInPage] NextAuth signIn returned an error for provider ${provider}:`,
          result.error
        );
        toast.error(result.error || "Sign-in failed. Please try again.");
        setIsLoading(false);
      } else if (result?.ok && result.url) {
        // This block is relevant if redirect: false
        logger.info(
          `[SignInPage] Sign-in with ${provider} successful (redirect:false), navigating to ${result.url}`
        );
        router.push(result.url);
      } else if (!result?.ok && !result?.error) {
        // This case implies redirect: true might have happened or flow is ongoing.
        // If signIn doesn't throw and doesn't error, but isn't "ok", it could be mid-redirect.
        // Usually, you wouldn't need this if redirect: true.
        logger.info(
          `[SignInPage] signIn call for ${provider} completed without explicit error or ok (likely redirecting). Result:`,
          result
        );
      }
      // For OAuth, often signIn itself handles the redirect, so setIsLoading(false) might only be hit on error if redirect:true
      // If redirect:false, then setIsLoading(false) is appropriate after handling result.
    } catch (error: any) {
      logger.error(`[SignInPage] Exception during sign-in with ${provider}:`, {
        message: error.message,
        stack: error.stack,
      });
      toast.error("An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-red-50 to-pink-50 p-4">
      <Toaster richColors />
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl border-orange-200/50 bg-white/80 backdrop-blur-md">
        <CardContent className="space-y-6">
          <div className="flex justify-center mb-2">
            <div className="p-3 rounded-full bg-primary/10">
              <LogIn className="w-7 h-7 text-primary" />
            </div>
          </div>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
              Welcome Back!
            </h1>
            <p className="text-gray-500 text-sm sm:text-base">
              Sign in with Google to access your Casava account.
            </p>
          </div>
          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full h-11 text-sm sm:text-base bg-white hover:bg-gray-50 border-gray-300 hover:border-gray-400 transition-all"
              onClick={() => handleSignIn("google")}
              disabled={isLoading}
              aria-busy={isLoading}
            >
              {isLoading ? (
                <span className="animate-pulse">Signing in...</span>
              ) : (
                <>
                  <Image
                    src="/google-logo.svg"
                    alt="Google"
                    width={20}
                    height={20}
                    className="mr-2.5"
                  />
                  Sign in with Google
                </>
              )}
            </Button>
          </div>
          <p className="text-center text-xs text-gray-400 pt-2">
            By signing in, you agree to Casava&apos;s
            <br />
            <Link href="/terms" className="underline hover:text-primary">
              Terms of Service
            </Link>{" "}
            &{" "}
            <Link href="/privacy" className="underline hover:text-primary">
              Privacy Policy
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
