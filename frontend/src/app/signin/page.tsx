// frontend/src/app/signin/page.tsx
"use client";

import { useState } from "react";
import { signIn, SignInResponse } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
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
    <div className="flex flex-grow flex-col items-center justify-center p-4">
      <Card className="w-full max-w-md border-2 border-gray-200">
        <CardContent className="p-8 space-y-6">
          <div className="flex flex-col items-center space-y-4">
            <div className="p-3 border-2 border-gray-200 rounded-md">
              <LogIn className="w-6 h-6 text-primary" />
            </div>
            <div className="space-y-2 text-center">
              <h1 className="text-2xl font-bold text-gray-900">Welcome Back</h1>
              <p className="text-gray-600 text-sm">
                Sign in with Google to continue
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full h-11 text-sm bg-white border-2 border-gray-200 hover:border-gray-300"
            onClick={() => handleSignIn("google")}
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span>Signing in...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center space-x-2">
                <Image
                  src="/logos/google.png"
                  alt="Google"
                  width={20}
                  height={20}
                />
                <span>Continue with Google</span>
              </div>
            )}
          </Button>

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
        </CardContent>
      </Card>
    </div>
  );
}
