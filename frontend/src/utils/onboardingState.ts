"use client";

import logger from "@/utils/logger";

export interface OnboardingState {
  destination: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  timestamp: number;
}

const ONBOARDING_STATE_KEY = "casava_onboarding_state";
const STATE_EXPIRY_HOURS = 24; // State expires after 24 hours

export const saveOnboardingState = (
  state: Omit<OnboardingState, "timestamp">
): void => {
  if (typeof window === "undefined") return;

  try {
    const stateWithTimestamp: OnboardingState = {
      ...state,
      timestamp: Date.now(),
    };

    localStorage.setItem(
      ONBOARDING_STATE_KEY,
      JSON.stringify(stateWithTimestamp)
    );
    logger.info("[OnboardingState] Onboarding state saved", stateWithTimestamp);
  } catch (error) {
    logger.error("[OnboardingState] Failed to save onboarding state:", error);
  }
};

export const getOnboardingState = (): OnboardingState | null => {
  if (typeof window === "undefined") return null;

  try {
    const stateString = localStorage.getItem(ONBOARDING_STATE_KEY);
    if (!stateString) return null;

    const state: OnboardingState = JSON.parse(stateString);

    // Check if state is expired
    const hoursElapsed = (Date.now() - state.timestamp) / (1000 * 60 * 60);
    if (hoursElapsed > STATE_EXPIRY_HOURS) {
      logger.info("[OnboardingState] Onboarding state expired, removing");
      clearOnboardingState();
      return null;
    }

    logger.info("[OnboardingState] Retrieved valid onboarding state", state);
    return state;
  } catch (error) {
    logger.error(
      "[OnboardingState] Failed to retrieve onboarding state:",
      error
    );
    clearOnboardingState();
    return null;
  }
};

export const clearOnboardingState = (): void => {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem(ONBOARDING_STATE_KEY);
    logger.info("[OnboardingState] Onboarding state cleared");
  } catch (error) {
    logger.error("[OnboardingState] Failed to clear onboarding state:", error);
  }
};

export const hasOnboardingState = (): boolean => {
  return getOnboardingState() !== null;
};
