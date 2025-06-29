"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  SparklesIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingTips } from "@/components/explore/LoadingTips";
import { useRouter } from "next/navigation";

type FormData = {
  budget: string;
  bedrooms: number;
  bathrooms: number;
  lifestyle: string;
  priorities: string[];
};

const PRIORITY_CARDS = [
  { id: "price", label: "Price", description: "Best value for money" },
  { id: "location", label: "Location", description: "Prime neighborhood" },
  { id: "amenities", label: "Amenities", description: "Features & facilities" },
  { id: "vibe", label: "Vibe", description: "Atmosphere & community" },
];

export default function AssistantPreferences() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    budget: "",
    bedrooms: 1,
    bathrooms: 1,
    lifestyle: "",
    priorities: [...PRIORITY_CARDS.map((card) => card.id)],
  });

  const handleStepperChange = (
    field: "bedrooms" | "bathrooms",
    increment: boolean
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: Math.max(1, increment ? prev[field] + 1 : prev[field] - 1),
    }));
  };

  const handlePriorityMove = (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= formData.priorities.length) return;

    const newPriorities = [...formData.priorities];
    [newPriorities[index], newPriorities[newIndex]] = [
      newPriorities[newIndex],
      newPriorities[index],
    ];

    setFormData((prev) => ({
      ...prev,
      priorities: newPriorities,
    }));
  };

  const handleNext = () => {
    if (currentStep < 2) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);

    // Store preferences in localStorage for the results page
    const preferences = {
      budget: {
        min: 0,
        max: parseInt(formData.budget) || 3000,
      },
      bedrooms: formData.bedrooms,
      bathrooms: formData.bathrooms,
      city: "Seattle", // Default to Seattle for now - you may want to add city selection
      lifestyle: formData.lifestyle
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      priorities: formData.priorities,
      moveInDate: new Date().toISOString().split("T")[0], // Default to today
      duration: "flexible",
    };

    localStorage.setItem("assistantPreferences", JSON.stringify(preferences));

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 3000));
    setIsLoading(false);

    // Navigate to results page
    router.push("/assistant/results");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-8">
          <h2 className="text-2xl font-semibold text-gray-900">
            Analyzing Listings...
          </h2>
          <LoadingTips />
          <p className="text-gray-600">
            Comparing thousands of listings to your unique preferences...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-16">
        <AnimatePresence mode="wait">
          {/* Step 1: The Essentials */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="bg-white rounded-2xl p-8 border border-gray-200"
            >
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  The Essentials
                </h1>
                <p className="text-lg text-gray-600">
                  Let&apos;s start with the basics.
                </p>
              </div>

              <div className="space-y-6">
                {/* Budget */}
                <div>
                  <label className="text-base font-medium text-gray-900 mb-2 block">
                    Maximum Monthly Rent
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-lg text-gray-500">
                      $
                    </span>
                    <Input
                      type="number"
                      placeholder="2,500"
                      value={formData.budget}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          budget: e.target.value,
                        }))
                      }
                      className="h-11 pl-8 rounded-full border-gray-200 focus:ring-orange-500"
                    />
                  </div>
                </div>

                {/* Bedrooms & Bathrooms */}
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-base font-medium text-gray-900 mb-2 block">
                      Bedrooms
                    </label>
                    <div className="flex items-center space-x-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleStepperChange("bedrooms", false)}
                        className="h-10 w-10 rounded-full p-0"
                        disabled={formData.bedrooms <= 1}
                      >
                        -
                      </Button>
                      <span className="text-lg font-semibold w-8 text-center">
                        {formData.bedrooms}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleStepperChange("bedrooms", true)}
                        className="h-10 w-10 rounded-full p-0"
                      >
                        +
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="text-base font-medium text-gray-900 mb-2 block">
                      Bathrooms
                    </label>
                    <div className="flex items-center space-x-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleStepperChange("bathrooms", false)}
                        className="h-10 w-10 rounded-full p-0"
                        disabled={formData.bathrooms <= 1}
                      >
                        -
                      </Button>
                      <span className="text-lg font-semibold w-8 text-center">
                        {formData.bathrooms}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleStepperChange("bathrooms", true)}
                        className="h-10 w-10 rounded-full p-0"
                      >
                        +
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end mt-8">
                <Button
                  onClick={handleNext}
                  disabled={!formData.budget}
                  className="px-8 py-3 rounded-full bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50"
                >
                  Continue
                  <ChevronRightIcon className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Lifestyle & Priorities */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="bg-white rounded-2xl p-8 border border-gray-200"
            >
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  Your Lifestyle & Priorities
                </h1>
                <p className="text-lg text-gray-600">
                  Help us understand what matters most to you.
                </p>
              </div>

              <div className="space-y-8">
                {/* Lifestyle */}
                <div>
                  <label className="text-base font-medium text-gray-900 mb-3 block">
                    Describe your ideal living situation
                  </label>
                  <textarea
                    value={formData.lifestyle}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        lifestyle: e.target.value,
                      }))
                    }
                    placeholder="I'm a nurse, so I need a very quiet building. I'll be working night shifts. A short, safe walk to a grocery store is a must. I love cooking, so a modern kitchen would be amazing..."
                    className="w-full h-32 p-4 border border-gray-200 rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    Mention your work, lifestyle, hobbies, or anything that
                    matters to you.
                  </p>
                </div>

                {/* Priorities */}
                <div>
                  <label className="text-base font-medium text-gray-900 mb-3 block">
                    What matters most? (Use arrows to reorder)
                  </label>
                  <div className="space-y-3">
                    {formData.priorities.map((priorityId, index) => {
                      const card = PRIORITY_CARDS.find(
                        (c) => c.id === priorityId
                      );
                      if (!card) return null;

                      return (
                        <div
                          key={card.id}
                          className="flex items-center space-x-4 p-4 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-colors"
                        >
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-orange-100 text-orange-600 font-semibold text-sm">
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900">
                              {card.label}
                            </h3>
                            <p className="text-sm text-gray-600">
                              {card.description}
                            </p>
                          </div>
                          <div className="flex flex-col space-y-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handlePriorityMove(index, "up")}
                              disabled={index === 0}
                              className="h-6 w-6 p-0 hover:bg-gray-200"
                            >
                              <ChevronUpIcon className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handlePriorityMove(index, "down")}
                              disabled={
                                index === formData.priorities.length - 1
                              }
                              className="h-6 w-6 p-0 hover:bg-gray-200"
                            >
                              <ChevronDownIcon className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    This helps us make the right trade-offs when finding your
                    perfect match.
                  </p>
                </div>
              </div>

              <div className="flex justify-between mt-8">
                <Button
                  onClick={handleBack}
                  variant="outline"
                  className="px-8 py-3 rounded-full"
                >
                  <ChevronLeftIcon className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={formData.lifestyle.trim().length < 10}
                  className="px-8 py-3 rounded-full bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50"
                >
                  <SparklesIcon className="mr-2 h-4 w-4" />
                  Find My Matches
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress indicator */}
        <div className="flex justify-center mt-8 space-x-3">
          {[1, 2].map((step) => (
            <div
              key={step}
              className={`w-3 h-3 rounded-full transition-colors ${
                step <= currentStep ? "bg-orange-500" : "bg-gray-300"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
