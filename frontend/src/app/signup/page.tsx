"use client";

import { useState, useEffect } from "react";
import { signIn, SignInResponse, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import Image from "next/image";

export default function SignUp() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.user && !isLoading) {
      const createUserInDatabase = async () => {
        try {
          console.log(
            "Session available, creating user in database:",
            session.user
          );

          const addNewUserResponse = await fetch(
            "http://localhost:3001/api/user/addNewUser",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                email: session.user?.email,
                name: session.user?.name,
              }),
            }
          );

          const data = await addNewUserResponse.json();
          console.log("API response:", data);

          if (!addNewUserResponse.ok) {
            console.error("Failed to create user:", data.error);
          } else {
            console.log("User created successfully");
            router.push("/explore");
          }
        } catch (error) {
          console.error("Error creating user:", error);
          toast.error("Something went wrong. Please try again.");
        }
      };

      createUserInDatabase();
    }
  }, [session, router, isLoading]);

  async function handleSignUp(provider: string) {
    setIsLoading(true);

    try {
      await signIn(provider, {
        callbackUrl: window.location.origin + "/signup",
        redirect: true,
      });
    } catch (error) {
      console.error("Sign-up error:", error);
      toast.error("Authentication failed. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-secondary/5 to-primary/5">
      <Toaster />
      <Card className="w-full max-w-md mx-4 p-8 shadow-xl border-secondary/20">
        <CardContent className="space-y-6">
          <div className="flex justify-center">
            <div className="p-4 rounded-2xl bg-secondary/10">
              <UserPlus className="w-8 h-8 text-secondary" />
            </div>
          </div>

          <div className="space-y-2 text-center">
            <h1 className="text-3xl font-bold tracking-tight text-secondary">
              Create an account
            </h1>
            <p className="text-muted-foreground">
              Sign up to continue your journey with Casava
            </p>
          </div>

          <div className="space-y-4">
            <Button
              variant="outline"
              className="w-full h-11 bg-white hover:bg-secondary/5 border-secondary/30"
              onClick={() => handleSignUp("google")}
              disabled={isLoading}
            >
              <Image
                src="/logo.png"
                alt="Google"
                width={20}
                height={20}
                className="mr-2"
              />
              Sign up with Google
            </Button>

            <Button
              variant="outline"
              className="w-full h-11 bg-white hover:bg-secondary/5 border-secondary/30"
              onClick={() => handleSignUp("facebook")}
              disabled={isLoading}
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Sign up with Facebook
            </Button>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            By signing up, you agree to our{" "}
            <a href="/terms" className="text-secondary hover:underline">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="/privacy" className="text-secondary hover:underline">
              Privacy Policy
            </a>
          </p>

          <div className="flex items-center justify-center gap-2 text-sm">
            <span className="text-muted-foreground">
              Already have an account?
            </span>
            <Button
              variant="link"
              className="h-auto p-0 text-secondary hover:no-underline"
              onClick={() => router.push("/signin")}
            >
              Sign in
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
