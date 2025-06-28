// frontend/src/components/explore/OnboardingWizard.tsx
"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowPathIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
} from "@heroicons/react/24/outline";
import { cn } from "@/lib/utils";
import { PlaceAutocomplete } from "./places-autocomplete";
import { APIProvider } from "@vis.gl/react-google-maps";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import {
  DayPicker,
  type DayPickerProps,
  type DateRange,
} from "react-day-picker";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  saveOnboardingState,
  getOnboardingState,
  clearOnboardingState,
} from "@/utils/onboardingState";
import logger from "@/utils/logger";

// Define the structure for the search data
interface SearchData {
  destination: string;
  // startDate?: string; // Commented out - no longer needed
  // endDate?: string; // Commented out - no longer needed
  // budget?: number; // Commented out - no longer needed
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

// CustomCalendar component commented out since we're not using date picker
/*
const CustomCalendar = ({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: DayPickerProps) => {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 rounded-full"
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse",
        head_row: "flex",
        head_cell: "text-gray-500 rounded-md w-9 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        cell: cn(
          "h-9 w-9 p-0 text-center text-sm relative",
          // Cell is responsible for the pill background
          "[&:has([aria-selected])]:bg-orange-100",
          "[&:has([aria-selected].day-outside)]:bg-orange-100/50",
          "[&:has([aria-selected].day-range-start)]:rounded-l-full",
          "[&:has([aria-selected].day-range-end)]:rounded-r-full",
          // Handle single-day selection
          "[&:has([aria-selected]:not(.day-range-end):not(.day-range-start))]:rounded-none"
        ),
        day: cn(
          "h-9 w-9 p-0 font-normal transition-colors",
          // Hover effect for non-selected days
          "hover:bg-gray-100/80 hover:rounded-full"
        ),
        day_selected: "text-primary-foreground",
        day_today: "bg-gray-100 text-gray-900 rounded-full",
        day_outside:
          "day-outside text-gray-400 opacity-50 aria-selected:text-gray-400/90",
        day_disabled: "text-gray-400 opacity-50",
        day_range_middle:
          "aria-selected:bg-transparent aria-selected:text-orange-900 hover:aria-selected:bg-transparent",
        day_range_start:
          "day-range-start rounded-full bg-orange-500 text-white hover:bg-orange-600",
        day_range_end:
          "day-range-end rounded-full bg-orange-500 text-white hover:bg-orange-600",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => (
          <ChevronLeftIcon className={cn("size-4", className)} {...props} />
        ),
        IconRight: ({ className, ...props }) => (
          <ChevronRightIcon className={cn("size-4", className)} {...props} />
        ),
      }}
      {...props}
    />
  );
};
*/

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onSubmit,
  isSubmitting,
}) => {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [searchData, setSearchData] = useState<SearchData>({ destination: "" });
  // const [dateRange, setDateRange] = useState<DateRange | undefined>(); // Commented out - no longer needed

  // Check for saved state on component mount
  useEffect(() => {
    const savedState = getOnboardingState();
    if (savedState) {
      logger.info(
        "[OnboardingWizard] Restoring saved onboarding state",
        savedState
      );
      setSearchData({
        destination: savedState.destination,
        // startDate: savedState.startDate, // Commented out - no longer needed
        // endDate: savedState.endDate, // Commented out - no longer needed
        // budget: savedState.budget, // Commented out - no longer needed
      });

      // Date range restoration commented out since we're not using dates
      /*
      // Restore date range if available
      if (savedState.startDate && savedState.endDate) {
        try {
          const fromDate = new Date(savedState.startDate + "T00:00:00.000Z");
          const toDate = new Date(savedState.endDate + "T00:00:00.000Z");

          if (!isNaN(fromDate.getTime()) && !isNaN(toDate.getTime())) {
            setDateRange({
              from: fromDate,
              to: toDate,
            });
            logger.info("[OnboardingWizard] Date range restored successfully", {
              from: fromDate,
              to: toDate,
            });
          } else {
            logger.warn(
              "[OnboardingWizard] Invalid dates in saved state, skipping date range restoration"
            );
          }
        } catch (error) {
          logger.error("[OnboardingWizard] Error parsing saved dates:", error);
        }
      }
      */

      // Clear the saved state since we're using it
      clearOnboardingState();
    }
  }, []);

  // const handleNext = () => setStep((s) => s + 1); // Commented out - no longer needed
  // const handleBack = () => setStep((s) => s - 1); // Commented out - no longer needed

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Check authentication status
    if (sessionStatus === "loading") {
      logger.info("[OnboardingWizard] Session still loading, waiting...");
      return;
    }

    if (sessionStatus === "unauthenticated") {
      // Save current state before redirecting to sign in
      logger.info(
        "[OnboardingWizard] User not authenticated, saving state and redirecting to sign in"
      );
      saveOnboardingState({
        destination: searchData.destination,
        // startDate: searchData.startDate, // Commented out - no longer needed
        // endDate: searchData.endDate, // Commented out - no longer needed
        // budget: searchData.budget, // Commented out - no longer needed
      });

      // Redirect to sign in with callback URL to return to explore page
      router.push("/signin?callbackUrl=/explore");
      return;
    }

    if (sessionStatus === "authenticated") {
      // User is authenticated, proceed with the normal flow
      logger.info(
        "[OnboardingWizard] User authenticated, proceeding with feed creation"
      );
      onSubmit(searchData);
    }
  };

  const handlePlaceSelect = (place: google.maps.places.PlaceResult | null) => {
    if (place?.formatted_address) {
      setSearchData({ ...searchData, destination: place.formatted_address });
    }
  };

  // Date range handling commented out since we're not using dates
  /*
  const handleDateRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range);

    if (range?.from) {
      const startDate = new Date(
        Date.UTC(
          range.from.getFullYear(),
          range.from.getMonth(),
          range.from.getDate()
        )
      );

      const endDate = range.to
        ? new Date(
            Date.UTC(
              range.to.getFullYear(),
              range.to.getMonth(),
              range.to.getDate()
            )
          )
        : undefined;

      setSearchData({
        ...searchData,
        startDate: startDate.toISOString().split("T")[0],
        endDate: endDate ? endDate.toISOString().split("T")[0] : undefined,
      });
    } else {
      setSearchData({
        ...searchData,
        startDate: undefined,
        endDate: undefined,
      });
    }
  };
  */

  return (
    <div className="min-h-screen w-full flex flex-col">
      {/* Progress bar - updated for single step */}
      <div className="w-full h-0.5 bg-gray-100/50 transition-colors duration-200">
        <motion.div
          className="h-full bg-orange-500 transition-colors duration-200"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }} // Always 100% since we only have 1 step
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
                    <APIProvider apiKey={process.env.NEXT_PUBLIC_Maps_API_KEY!}>
                      <PlaceAutocomplete
                        onPlaceSelect={handlePlaceSelect}
                        initialValue={searchData.destination}
                      />
                    </APIProvider>
                  </div>
                  <Button
                    onClick={handleSubmit}
                    disabled={
                      !searchData.destination ||
                      isSubmitting ||
                      sessionStatus === "loading"
                    }
                    className="w-full h-11 rounded-full transition-colors duration-200"
                  >
                    {isSubmitting || sessionStatus === "loading" ? (
                      <ArrowPathIcon className="h-4 w-4 animate-spin transition-colors duration-200" />
                    ) : (
                      <ArrowRightIcon className="h-4 w-4 transition-colors duration-200" />
                    )}
                    Continue
                  </Button>
                </div>
              </div>
            </WizardStep>
          )}

          {/* Step 2 (Date picker) commented out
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
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="date-range"
                      className="text-xs text-gray-600"
                    >
                      Select your stay dates
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          id="date-range"
                          variant="outline"
                          className="w-full justify-start text-left font-normal h-11 rounded-full bg-white border-gray-200 hover:bg-gray-50 transition-colors duration-200 relative"
                        >
                          <span className="text-sm text-gray-700">
                            {dateRange?.from ? (
                              dateRange.to ? (
                                <>
                                  {format(dateRange.from, "MM/dd/yy")} -{" "}
                                  {format(dateRange.to, "MM/dd/yy")}
                                </>
                              ) : (
                                format(dateRange.from, "MM/dd/yy")
                              )
                            ) : (
                              "Select dates"
                            )}
                          </span>
                          <CalendarIcon className="h-4 w-4 text-gray-500 absolute right-4 top-1/2 -translate-y-1/2" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto p-0 border border-gray-200 rounded-2xl bg-white shadow-none"
                        align="start"
                      >
                        <CustomCalendar
                          mode="range"
                          selected={dateRange}
                          onSelect={handleDateRangeSelect}
                          numberOfMonths={2}
                          initialFocus
                          className="rounded-2xl"
                        />
                      </PopoverContent>
                    </Popover>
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
                      disabled={!dateRange?.from || !dateRange?.to}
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
          */}

          {/* Step 3 (Budget) commented out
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
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={searchData.budget || ""}
                      onChange={(e) => {
                        const value = e.target.value;
                        // Allow empty input
                        if (value === "") {
                          setSearchData({
                            ...searchData,
                            budget: undefined,
                          });
                          return;
                        }
                        // Remove leading zeros unless it's just "0"
                        const cleanValue = value.replace(/^0+/, "") || "0";
                        // Only allow positive numbers
                        if (!/^-/.test(cleanValue)) {
                          setSearchData({
                            ...searchData,
                            budget: parseInt(cleanValue),
                          });
                        }
                      }}
                      placeholder="1,500"
                      className="h-11 pl-8 rounded-full bg-gray-50/50 border-gray-200 transition-colors duration-200 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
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
                      onClick={handleSubmit}
                      disabled={isSubmitting || sessionStatus === "loading"}
                      className="flex-1 h-11 rounded-full transition-colors duration-200"
                    >
                      {isSubmitting || sessionStatus === "loading" ? (
                        <Loader2 className="h-4 w-4 animate-spin transition-colors duration-200" />
                      ) : (
                        <ArrowRight className="h-4 w-4 transition-colors duration-200" />
                      )}
                      Continue
                    </Button>
                  </div>
                </div>
              </div>
            </WizardStep>
          )}
          */}
        </AnimatePresence>
      </div>
    </div>
  );
};
