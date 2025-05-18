"use client";

import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useCallback,
} from "react";
import logger from "@/utils/logger";

interface BackendSessionContextType {
  isBackendSessionReady: boolean;
  // setBackendSessionReady now accepts an optional userId to associate the readiness with a specific user
  setBackendSessionReady: (isReady: boolean, userId?: string | null) => void;
  // currentReadyBackendUserId stores the ID of the user for whom the backend session is confirmed ready
  currentReadyBackendUserId: string | null | undefined;
}

const BackendSessionContext = createContext<
  BackendSessionContextType | undefined
>(undefined);

export const BackendSessionProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [isBackendSessionReady, setIsBackendSessionReadyState] =
    useState(false);
  // Stores the backendUserId for whom the session is currently considered ready.
  // This helps differentiate readiness across user switches.
  const [currentReadyBackendUserId, setCurrentReadyBackendUserId] = useState<
    string | null | undefined
  >(null);

  const setBackendSessionReady = useCallback(
    (isReady: boolean, userId?: string | null) => {
      // Logging the change for clarity
      logger.debug(
        `[BackendSessionContext] Setting isBackendSessionReady: ${isReady} for userId: ${
          userId === undefined ? "N/A (resetting)" : userId || "null"
        }`
      );
      setIsBackendSessionReadyState(isReady);
      // If setting to ready, store the associated userId. If not ready, clear it.
      setCurrentReadyBackendUserId(isReady ? userId : null);
    },
    []
  );

  return (
    <BackendSessionContext.Provider
      value={{
        isBackendSessionReady,
        setBackendSessionReady,
        currentReadyBackendUserId,
      }}
    >
      {children}
    </BackendSessionContext.Provider>
  );
};

export const useBackendSession = (): BackendSessionContextType => {
  const context = useContext(BackendSessionContext);
  if (context === undefined) {
    throw new Error(
      "useBackendSession must be used within a BackendSessionProvider"
    );
  }
  return context;
};
