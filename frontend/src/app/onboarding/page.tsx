"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  GraduationCap,
  Briefcase,
  Users,
  ArrowRight,
  ArrowLeft,
  LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Types
type UserType = "student" | "professional" | "other";

interface FormData {
  username: string;
  firstName: string;
  lastName: string;
  userType: UserType | "";
}

interface UserTypeOption {
  id: UserType;
  title: string;
  description: string;
  icon: LucideIcon;
}

// Constants
const USER_TYPE_OPTIONS: UserTypeOption[] = [
  {
    id: "student",
    title: "Student",
    description: "I'm looking for housing during my studies",
    icon: GraduationCap,
  },
  {
    id: "professional",
    title: "Professional",
    description: "I'm looking for housing for work or career",
    icon: Briefcase,
  },
  {
    id: "other",
    title: "Other",
    description: "I'm looking for housing for other reasons",
    icon: Users,
  },
];

// Components
const Header = ({ step }: { step: number }) => (
  <header className="py-6 px-4 border-b">
    <div className="max-w-5xl mx-auto flex justify-between items-center">
      <div className="text-2xl font-bold">
        <span className="text-primary">Casava</span>
        <span className="text-secondary">.</span>
      </div>
      <div className="text-sm text-muted-foreground">Step {step} of 2</div>
    </div>
  </header>
);

const ProgressIndicator = ({ step }: { step: number }) => (
  <div className="mb-12">
    <div className="flex space-x-1">
      <div
        className={cn(
          "h-1 flex-1 rounded-full",
          step >= 1 ? "bg-primary" : "bg-gray-200"
        )}
      />
      <div
        className={cn(
          "h-1 flex-1 rounded-full",
          step >= 2 ? "bg-primary" : "bg-gray-200"
        )}
      />
    </div>
  </div>
);

const PageTitle = ({ step }: { step: number }) => (
  <div className="mb-12">
    <h1 className="text-4xl font-bold mb-4">
      {step === 1 ? "What's your name?" : "What brings you to Casava?"}
    </h1>
    <p className="text-lg text-muted-foreground">
      {step === 1
        ? "Let's get to know you better"
        : "This helps us personalize your experience"}
    </p>
  </div>
);

const PersonalInfoForm = ({
  formData,
  handleChange,
  handleNext,
}: {
  formData: FormData;
  handleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleNext: () => void;
}) => (
  <form
    onSubmit={(e) => {
      e.preventDefault();
      handleNext();
    }}
    className="space-y-6"
  >
    <div className="space-y-4">
      <div>
        <label htmlFor="firstName" className="block text-sm font-medium mb-1">
          First name
        </label>
        <Input
          id="firstName"
          name="firstName"
          placeholder="John"
          value={formData.firstName}
          onChange={handleChange}
          required
          className="h-12 text-lg border-gray-300 focus:border-primary focus:ring-primary"
        />
      </div>

      <div>
        <label htmlFor="lastName" className="block text-sm font-medium mb-1">
          Last name
        </label>
        <Input
          id="lastName"
          name="lastName"
          placeholder="Doe"
          value={formData.lastName}
          onChange={handleChange}
          required
          className="h-12 text-lg border-gray-300 focus:border-primary focus:ring-primary"
        />
      </div>

      <div>
        <label htmlFor="username" className="block text-sm font-medium mb-1">
          Username
        </label>
        <Input
          id="username"
          name="username"
          placeholder="johndoe"
          value={formData.username}
          onChange={handleChange}
          required
          className="h-12 text-lg border-gray-300 focus:border-primary focus:ring-primary"
        />
        <p className="mt-1 text-sm text-muted-foreground">
          This will be your unique identifier on Casava
        </p>
      </div>
    </div>

    <div className="pt-6">
      <Button
        type="submit"
        className="w-full h-12 bg-black hover:bg-gray-800 text-lg"
      >
        Continue
        <ArrowRight className="ml-2 h-5 w-5" />
      </Button>
    </div>
  </form>
);

const UserTypeSelector = ({
  formData,
  handleUserTypeSelect,
  handleBack,
  handleSubmit,
  isLoading,
}: {
  formData: FormData;
  handleUserTypeSelect: (type: UserType) => void;
  handleBack: () => void;
  handleSubmit: (e: React.FormEvent) => void;
  isLoading: boolean;
}) => (
  <div className="space-y-8">
    <div className="grid grid-cols-1 gap-4">
      {USER_TYPE_OPTIONS.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => handleUserTypeSelect(option.id)}
            className={cn(
              "flex items-center p-6 rounded-xl border transition-all",
              formData.userType === option.id
                ? "border-primary bg-primary/5"
                : "border-gray-200 hover:border-primary/50"
            )}
          >
            <div
              className={cn(
                "p-3 rounded-full mr-4",
                formData.userType === option.id
                  ? "bg-primary/10"
                  : "bg-gray-100"
              )}
            >
              <Icon
                className={cn(
                  "h-6 w-6",
                  formData.userType === option.id
                    ? "text-primary"
                    : "text-gray-500"
                )}
              />
            </div>
            <div className="text-left">
              <span className="font-medium text-lg block">{option.title}</span>
              <span className="text-sm text-muted-foreground">
                {option.description}
              </span>
            </div>
          </button>
        );
      })}
    </div>

    <div className="flex space-x-4 pt-6">
      <Button
        type="button"
        variant="outline"
        className="flex-1 h-12 border-gray-300"
        onClick={handleBack}
      >
        <ArrowLeft className="mr-2 h-5 w-5" />
        Back
      </Button>
      <Button
        type="button"
        className="flex-1 h-12 bg-black hover:bg-gray-800"
        disabled={!formData.userType || isLoading}
        onClick={handleSubmit}
      >
        {isLoading ? "Saving..." : "Complete Profile"}
      </Button>
    </div>
  </div>
);

// Main component
export default function Onboarding() {
  // State
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    username: "",
    firstName: "",
    lastName: "",
    userType: "",
  });

  // Hooks
  const router = useRouter();
  const { data: session, update } = useSession();

  // Redirect if not authenticated
  if (!session) {
    router.push("/signin");
    return null;
  }

  // Event handlers
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleUserTypeSelect = (type: UserType) => {
    setFormData((prev) => ({ ...prev, userType: type }));
  };

  const validateStep1 = (): boolean => {
    if (!formData.username || !formData.firstName || !formData.lastName) {
      toast.error("Please fill in all fields");
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && !validateStep1()) {
      return;
    }
    setStep(step + 1);
  };

  const handleBack = () => {
    setStep(step - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.userType) {
      toast.error("Please select a user type");
      return;
    }

    setIsLoading(true);

    try {
      // Here you would typically send the data to your API
      console.log("Submitting form data:", formData);

      // Update the session with the new user data
      await update({
        ...session,
        user: {
          ...session?.user,
          name: `${formData.firstName} ${formData.lastName}`,
          username: formData.username,
          userType: formData.userType,
        },
      });

      toast.success("Profile updated successfully!");
      router.push("/explore");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Failed to update profile. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Toaster />
      <Header step={step} />

      <main className="max-w-3xl mx-auto px-4 py-12">
        <PageTitle step={step} />
        <ProgressIndicator step={step} />

        {step === 1 ? (
          <PersonalInfoForm
            formData={formData}
            handleChange={handleChange}
            handleNext={handleNext}
          />
        ) : (
          <UserTypeSelector
            formData={formData}
            handleUserTypeSelect={handleUserTypeSelect}
            handleBack={handleBack}
            handleSubmit={handleSubmit}
            isLoading={isLoading}
          />
        )}
      </main>
    </div>
  );
}
