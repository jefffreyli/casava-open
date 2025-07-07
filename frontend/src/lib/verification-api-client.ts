/**
 * Verification API client for phone verification functionality
 */
import {
  SendVerificationCodeRequest,
  SendVerificationCodeResponse,
  VerifyPhoneRequest,
  VerifyPhoneResponse,
  VerificationStatusResponse,
} from "@/types/user";
import { backendFetch } from "@/lib/backend-fetch";

export const verificationApiClient = {
  /**
   * Send SMS verification code to phone number
   */
  async sendVerificationCode(
    data: SendVerificationCodeRequest
  ): Promise<SendVerificationCodeResponse> {
    try {
      const response = await backendFetch("/verification/send-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ message: "Failed to send verification code" }));
        return {
          success: false,
          message: errorData.message || "Failed to send verification code",
        };
      }

      return await response.json();
    } catch (error) {
      console.error("Error sending verification code:", error);
      return {
        success: false,
        message: "Network error. Please try again.",
      };
    }
  },

  /**
   * Verify phone number with SMS code
   */
  async verifyPhone(data: VerifyPhoneRequest): Promise<VerifyPhoneResponse> {
    try {
      const response = await backendFetch("/verification/verify-phone", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ message: "Failed to verify phone number" }));
        return {
          success: false,
          message: errorData.message || "Failed to verify phone number",
        };
      }

      return await response.json();
    } catch (error) {
      console.error("Error verifying phone number:", error);
      return {
        success: false,
        message: "Network error. Please try again.",
      };
    }
  },

  /**
   * Get user verification status
   */
  async getVerificationStatus(): Promise<VerificationStatusResponse> {
    try {
      const response = await backendFetch("/verification/status", {
        method: "GET",
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ message: "Failed to get verification status" }));
        return {
          success: false,
          message: errorData.message || "Failed to get verification status",
        };
      }

      return await response.json();
    } catch (error) {
      console.error("Error getting verification status:", error);
      return {
        success: false,
        message: "Network error. Please try again.",
      };
    }
  },
};
