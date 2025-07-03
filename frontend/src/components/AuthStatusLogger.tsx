"use client";
import { useEffect } from "react";

interface AuthStatusLoggerProps {
  isAuthenticated: boolean;
}

const AuthStatusLogger = ({ isAuthenticated }: AuthStatusLoggerProps) => {
  useEffect(() => {
     
    console.log(
      isAuthenticated
        ? "[AuthStatusLogger] User is authenticated."
        : "[AuthStatusLogger] User is NOT authenticated."
    );
  }, [isAuthenticated]);

  return null;
};

export default AuthStatusLogger;
