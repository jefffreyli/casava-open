"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { z } from "zod";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

const signUpSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    password: z.string().min(8, "Password must be at least 8 characters long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export default function SignUp() {
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const router = useRouter();

  async function handleSignUp(email: string, password: string) {
    try {
      const response = await fetch("/api/createUser", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error("Failed to create user");
      }

      const newUser = await response.json();

      // Sign in the user
      const signInResult = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });

      if (signInResult?.ok) {
        console.log("Signed in");
        router.push("/feed");
      } else {
        throw new Error("Failed to sign in");
      }
    } catch (error) {
      console.error("Error during sign-up:", error);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setErrors({});

    const formData = new FormData(event.currentTarget);
    const data = {
      email: formData.get("email") as string,
      firstName: formData.get("firstName") as string,
      lastName: formData.get("lastName") as string,
      password: formData.get("password") as string,
      confirmPassword: formData.get("confirmPassword") as string,
    };

    try {
      signUpSchema.parse(data);

      // Create the user
      await handleSignUp(data.email, data.password);
    } catch (error) {
      if (error instanceof z.ZodError) {
        // Handle Zod validation errors to conform with typescript
        const fieldErrors = error.flatten().fieldErrors;
        const formattedErrors: Record<string, string> = {};

        for (const key in fieldErrors) {
          if (fieldErrors[key]) {
            formattedErrors[key] = fieldErrors[key].join(", "); // Join array into a single string
          } else {
            formattedErrors[key] = ""; // Default to an empty string if undefined
          }
        }

        setErrors(formattedErrors);
      } else {
        toast("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100">
        <Toaster />
      <Card className="w-full max-w-md mx-4 p-8 shadow-xl">
        <CardContent className="space-y-6">
          <div className="flex justify-center">
            <div className="p-3 rounded-2xl bg-gray-50 shadow-sm">
              <UserPlus className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              Create an account
            </h1>
            <p className="text-muted-foreground">
              Sign up to get started with your new account
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-4">
              <div>
                <Input
                  name="email"
                  type="email"
                  placeholder="Email"
                  required
                  className="bg-gray-50"
                />
                {errors.email && (
                  <p className="text-sm text-red-500 mt-1">{errors.email}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Input
                    name="firstName"
                    placeholder="First Name"
                    required
                    className="bg-gray-50"
                  />
                  {errors.firstName && (
                    <p className="text-sm text-red-500 mt-1">
                      {errors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <Input
                    name="lastName"
                    placeholder="Last Name"
                    required
                    className="bg-gray-50"
                  />
                  {errors.lastName && (
                    <p className="text-sm text-red-500 mt-1">
                      {errors.lastName}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <Input
                  name="password"
                  type="password"
                  placeholder="Password"
                  required
                  className="bg-gray-50"
                />
                {errors.password && (
                  <p className="text-sm text-red-500 mt-1">{errors.password}</p>
                )}
              </div>
              <div>
                <Input
                  name="confirmPassword"
                  type="password"
                  placeholder="Confirm Password"
                  required
                  className="bg-gray-50"
                />
                {errors.confirmPassword && (
                  <p className="text-sm text-red-500 mt-1">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            </div>
            <Button
              type="submit"
              className="w-full bg-gray-900 hover:bg-gray-800"
              disabled={isLoading}
            >
              {isLoading ? "Creating account..." : "Sign Up"}
            </Button>
          </form>

          <div className="text-center">
            <Button
              variant="link"
              className="text-sm text-muted-foreground"
              onClick={() => router.push("/auth/sign-in")}
            >
              Already have an account? Sign in
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
