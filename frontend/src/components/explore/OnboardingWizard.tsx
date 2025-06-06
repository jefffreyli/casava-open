// frontend/src/components/explore/OnboardingWizard.tsx
"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

// Define the structure for the search data
interface SearchData {
  destination: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
}

// Define the props, including the submission handler
interface OnboardingWizardProps {
  onSubmit: (data: SearchData) => void;
  isSubmitting: boolean;
}

const WizardStep = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -10 }}
    transition={{ duration: 0.2 }}
    className="w-full max-w-md mx-auto px-4"
  >
    {children}
  </motion.div>
);

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onSubmit,
  isSubmitting,
}) => {
  const [step, setStep] = useState(1);
  const [searchData, setSearchData] = useState<SearchData>({ destination: "" });

  const handleNext = () => setStep((s) => s + 1);
  const handleBack = () => setStep((s) => s - 1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(searchData);
  };

  return (
    <div className="min-h-screen w-full flex flex-col">
      {/* Progress bar */}
      <div className="w-full h-0.5 bg-gray-100/50 transition-colors duration-200">
        <motion.div
          className="h-full bg-orange-500 transition-colors duration-200"
          initial={{ width: "0%" }}
          animate={{ width: `${(step / 3) * 100}%` }}
          transition={{ duration: 0.2 }}
        />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center py-8">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <WizardStep key="step1">
              <div className="space-y-6">
                <motion.div
                  className="space-y-1 text-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <h1 className="text-2xl font-medium transition-colors duration-200">
                    Where are you looking to stay?
                  </h1>
                </motion.div>
                <div className="space-y-3">
                  <div className="relative">
                    <Input
                      value={searchData.destination}
                      onChange={(e) =>
                        setSearchData({
                          ...searchData,
                          destination: e.target.value,
                        })
                      }
                      placeholder="e.g., Seattle, NYC, Austin"
                      className="h-11 pr-12 rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200"
                      autoFocus
                    />
                    <Button
                      onClick={handleNext}
                      disabled={!searchData.destination}
                      className="absolute right-1 top-1 h-9 w-9 rounded-full p-0 transition-colors duration-200"
                      variant="ghost"
                    >
                      <ArrowRight className="h-5 w-5 transition-colors duration-200" />
                    </Button>
                  </div>
                </div>
              </div>
            </WizardStep>
          )}

          {step === 2 && (
            <WizardStep key="step2">
              <div className="space-y-6">
                <motion.div
                  className="space-y-1 text-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <h1 className="text-2xl font-medium transition-colors duration-200">
                    How long are you staying?
                  </h1>
                </motion.div>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Input
                        type="date"
                        onChange={(e) =>
                          setSearchData({
                            ...searchData,
                            startDate: e.target.value,
                          })
                        }
                        className="h-11 rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200"
                      />
                    </div>
                    <div>
                      <Input
                        type="date"
                        onChange={(e) =>
                          setSearchData({
                            ...searchData,
                            endDate: e.target.value,
                          })
                        }
                        className="h-11 rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200"
                      />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="ghost"
                      onClick={handleBack}
                      className="flex-1 h-11 rounded-full transition-colors duration-200"
                    >
                      <ArrowLeft className="mr-2 h-4 w-4 transition-colors duration-200" />
                      Back
                    </Button>
                    <Button
                      onClick={handleNext}
                      className="flex-1 h-11 rounded-full transition-colors duration-200"
                    >
                      Continue
                      <ArrowRight className="ml-2 h-4 w-4 transition-colors duration-200" />
                    </Button>
                  </div>
                </div>
              </div>
            </WizardStep>
          )}

          {step === 3 && (
            <WizardStep key="step3">
              <div className="space-y-6">
                <motion.div
                  className="space-y-1 text-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <h1 className="text-2xl font-medium transition-colors duration-200">
                    What's your monthly budget?
                  </h1>
                </motion.div>
                <div className="space-y-3">
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-500 transition-colors duration-200">
                      $
                    </span>
                    <Input
                      type="number"
                      value={searchData.budget || ""}
                      onChange={(e) =>
                        setSearchData({
                          ...searchData,
                          budget: parseInt(e.target.value),
                        })
                      }
                      placeholder="1,500"
                      className="h-11 pl-8 pr-12 rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200"
                    />
                    <Button
                      onClick={handleSubmit}
                      disabled={isSubmitting}
                      className="absolute right-1 top-1 h-9 w-9 rounded-full p-0 transition-colors duration-200"
                      variant="ghost"
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin transition-colors duration-200" />
                      ) : (
                        <ArrowRight className="h-4 w-4 transition-colors duration-200" />
                      )}
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={handleBack}
                    className="w-full h-11 rounded-full transition-colors duration-200"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4 transition-colors duration-200" />
                    Back
                  </Button>
                </div>
              </div>
            </WizardStep>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
