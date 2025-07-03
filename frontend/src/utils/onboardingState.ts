"use client";

import logger from "@/utils/logger";

export interface OnboardingState {
  destination: string;
  // startDate?: string; // Commented out - no longer needed
  // endDate?: string; // Commented out - no longer needed
  // budget?: number; // Commented out - no longer needed
  timestamp: number;
}

const STORAGE_KEY = "onboarding_state";

export const saveOnboardingState = (
  state: Omit<OnboardingState, "timestamp">
) => {
  try {
    const stateWithTimestamp: OnboardingState = {
      ...state,
      timestamp: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateWithTimestamp));
    logger.info("[OnboardingState] Saved onboarding state", stateWithTimestamp);
  } catch (error) {
    logger.error(
      "[OnboardingState] Failed to save onboarding state:",
      error instanceof Error ? error : String(error)
    );
  }
};

export const getOnboardingState = (): OnboardingState | null => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const state: OnboardingState = JSON.parse(stored);

    // Check if state is older than 1 hour (3600000 ms)
    const isExpired = Date.now() - state.timestamp > 3600000;
    if (isExpired) {
      logger.info("[OnboardingState] Onboarding state expired, clearing");
      clearOnboardingState();
      return null;
    }

    logger.info("[OnboardingState] Retrieved onboarding state", state);
    return state;
  } catch (error) {
    logger.error(
      "[OnboardingState] Failed to get onboarding state:",
      error instanceof Error ? error : String(error)
    );
    return null;
  }
};

export const clearOnboardingState = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    logger.info("[OnboardingState] Cleared onboarding state");
  } catch (error) {
    logger.error(
      "[OnboardingState] Failed to clear onboarding state:",
      error instanceof Error ? error : String(error)
    );
  }
};

export const hasOnboardingState = (): boolean => {
  return getOnboardingState() !== null;
};
