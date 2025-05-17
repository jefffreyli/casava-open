// frontend/src/app/signup/page.tsx
"use client";

import { useState, useEffect } from "react";
import { signIn, useSession, SignInResponse } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Toaster, toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import logger from "@/utils/logger";

export default function SignUpPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();

  // If user is already authenticated, redirect them, e.g., to explore page
  useEffect(() => {
    if (status === "authenticated") {
      logger.info(
        "[SignUpPage] User already authenticated, redirecting to /explore."
      );
      router.replace("/explore");
    }
  }, [status, router]);

  async function handleSignUp(provider: string) {
    setIsLoading(true);
    logger.info(
      `[SignUpPage] Attempting sign-up/sign-in with provider: ${provider}`
    );
    try {
      const callbackUrl = searchParams.get("callbackUrl") || "/explore";
      const error = searchParams.get("error");

      if (error) {
        logger.warn(
          `[SignUpPage] Previous sign-in/up error detected: ${error}. Will redirect to /explore after current attempt.`
        );
        toast.error(
          `Authentication failed previously: ${error}. Please try again.`
        );
      }

      // For Google, signIn handles both sign-up and sign-in.
      // NextAuth and PrismaAdapter will create user if not exists.
      const result: SignInResponse = await signIn(provider, {
        callbackUrl: callbackUrl,
        redirect: false,
      });

      if (result?.error) {
        logger.error(
          `[SignUpPage] NextAuth signIn returned an error for provider ${provider}:`,
          result.error
        );
        toast.error(result.error || "Sign-up failed. Please try again.");
        setIsLoading(false);
      } else if (result?.ok) {
        logger.info(
          `[SignUpPage] Sign-up/sign-in with ${provider} successful, redirecting to ${
            result.url || callbackUrl
          }`
        );
        router.push(result.url || callbackUrl);
      } else {
        logger.info(
          `[SignUpPage] signIn call for ${provider} completed. Result:`,
          result
        );
        setIsLoading(false);
      }
    } catch (error: any) {
      logger.error(`[SignUpPage] Exception during sign-up with ${provider}:`, {
        message: error.message,
        stack: error.stack,
      });
      toast.error(
        "An unexpected error occurred during sign-up. Please try again."
      );
      setIsLoading(false);
    }
    // setIsLoading(false); // Keep loading as NextAuth will redirect
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-red-50 to-pink-50 p-4">
      <Toaster richColors />
      <Card className="w-full max-w-md p-6 sm:p-8 shadow-xl border-orange-200/50 bg-white/80 backdrop-blur-md">
        <CardContent className="space-y-6">
          <div className="flex justify-center mb-2">
            <div className="p-3 rounded-full bg-primary/10">
              <UserPlus className="w-7 h-7 text-primary" />
            </div>
          </div>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
              Create your Account
            </h1>
            <p className="text-gray-500 text-sm sm:text-base">
              Join Casava using your Google account.
            </p>
          </div>
          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full h-11 text-sm sm:text-base bg-white hover:bg-gray-50 border-gray-300 hover:border-gray-400 transition-all"
              onClick={() => handleSignUp("google")}
              disabled={isLoading || status === "authenticated"}
              aria-busy={isLoading}
            >
              {isLoading ? (
                <span className="animate-pulse">Processing...</span>
              ) : (
                <>
                  <Image
                    src="/google-logo.svg" // Make sure you have this in your /public folder
                    alt="Google"
                    width={20}
                    height={20}
                    className="mr-2.5"
                  />
                  Sign up with Google
                </>
              )}
            </Button>
          </div>
          <p className="text-center text-xs text-gray-400 pt-2">
            By signing up, you agree to Casava&apos;s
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
          <div className="text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link
              href="/signin"
              className="font-medium text-primary hover:underline"
            >
              Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
