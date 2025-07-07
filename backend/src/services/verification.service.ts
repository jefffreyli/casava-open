/**
 * Verification service for handling phone number verification via SMS
 * Uses Twilio for sending SMS verification codes
 */
import { PrismaClient } from "@prisma/client";
import twilio from "twilio";
import crypto from "crypto";
import logger from "../utils/logger.js";
import { environment } from "../config/environment.js";

const prisma = new PrismaClient();

// Initialize Twilio client
const twilioClient = twilio(
  environment.TWILIO_ACCOUNT_SID,
  environment.TWILIO_AUTH_TOKEN
);

// Verification code expiry (10 minutes)
const VERIFICATION_CODE_EXPIRY_MINUTES = 10;

export const verificationService = {
  /**
   * Generate a 6-digit verification code
   */
  generateVerificationCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  },

  /**
   * Send SMS verification code to phone number
   */
  async sendVerificationCode(
    userId: string,
    phoneNumber: string
  ): Promise<{ success: boolean; message: string }> {
    logger.info(
      `[VerificationService] Starting sendVerificationCode for userId: ${userId}, phone: ${phoneNumber}`
    );

    try {
      // Log environment check
      logger.info(
        `[VerificationService] Environment check - Twilio SID exists: ${!!environment.TWILIO_ACCOUNT_SID}, Auth Token exists: ${!!environment.TWILIO_AUTH_TOKEN}, Phone exists: ${!!environment.TWILIO_PHONE_NUMBER}`
      );

      // Validate phone number format (basic validation)
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      if (!phoneRegex.test(phoneNumber)) {
        logger.warn(
          `[VerificationService] Invalid phone number format: ${phoneNumber}`
        );
        return {
          success: false,
          message:
            "Please provide a valid phone number in E.164 format (e.g., +1234567890)",
        };
      }

      logger.info(
        `[VerificationService] Phone number format validated successfully`
      );

      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        logger.error(
          `[VerificationService] User not found for userId: ${userId}`
        );
        return {
          success: false,
          message: "User not found",
        };
      }

      logger.info(
        `[VerificationService] User found: ${user.email}, current verification status: phoneVerified=${user.phoneVerified}, isVerified=${user.isVerified}`
      );

      // Check if phone number is already verified by another user
      logger.info(
        `[VerificationService] Checking if phone number is already verified by another user`
      );
      const existingUser = await prisma.user.findFirst({
        where: {
          phoneNumber: phoneNumber,
          phoneVerified: true,
          id: { not: userId },
        },
      });

      if (existingUser) {
        logger.warn(
          `[VerificationService] Phone number ${phoneNumber} is already verified by user ${existingUser.id}`
        );
        return {
          success: false,
          message: "This phone number is already verified by another account",
        };
      }

      logger.info(
        `[VerificationService] Phone number is available for verification`
      );

      // Generate verification code
      const code = this.generateVerificationCode();
      const expiresAt = new Date(
        Date.now() + VERIFICATION_CODE_EXPIRY_MINUTES * 60 * 1000
      );

      logger.info(
        `[VerificationService] Generated verification code, expires at: ${expiresAt.toISOString()}`
      );

      // Delete existing verification codes for this user and phone
      const deletedCount = await prisma.verificationCode.deleteMany({
        where: {
          userId: userId,
          phone: phoneNumber,
        },
      });

      logger.info(
        `[VerificationService] Deleted ${deletedCount.count} existing verification codes`
      );

      // Store verification code
      const verificationRecord = await prisma.verificationCode.create({
        data: {
          userId: userId,
          code: code,
          phone: phoneNumber,
          expiresAt: expiresAt,
        },
      });

      logger.info(
        `[VerificationService] Stored verification code with ID: ${verificationRecord.id}`
      );

      // Check Twilio configuration before sending
      if (
        !environment.TWILIO_ACCOUNT_SID ||
        !environment.TWILIO_AUTH_TOKEN ||
        !environment.TWILIO_PHONE_NUMBER
      ) {
        logger.error(
          `[VerificationService] Missing Twilio configuration - SID: ${!!environment.TWILIO_ACCOUNT_SID}, Token: ${!!environment.TWILIO_AUTH_TOKEN}, Phone: ${!!environment.TWILIO_PHONE_NUMBER}`
        );
        return {
          success: false,
          message: "SMS service is not configured. Please contact support.",
        };
      }

      logger.info(
        `[VerificationService] Sending SMS via Twilio from ${environment.TWILIO_PHONE_NUMBER} to ${phoneNumber}`
      );

      // Send SMS using Twilio
      const message = await twilioClient.messages.create({
        body: `Your Casava verification code is: ${code}. This code expires in ${VERIFICATION_CODE_EXPIRY_MINUTES} minutes.`,
        from: environment.TWILIO_PHONE_NUMBER,
        to: phoneNumber,
      });

      logger.info(
        `[VerificationService] SMS sent successfully. Twilio Message SID: ${message.sid}, Status: ${message.status}`
      );

      logger.info(
        `[VerificationService] SMS verification code sent to ${phoneNumber} for user ${userId}`
      );

      return {
        success: true,
        message: "Verification code sent successfully",
      };
    } catch (error: any) {
      logger.error("[VerificationService] Error sending verification code:", {
        error: error.message,
        stack: error.stack,
        code: error.code,
        status: error.status,
        moreInfo: error.moreInfo,
        userId,
        phoneNumber,
      });

      // Handle Twilio-specific errors
      if (error.code && error.message) {
        logger.error(
          `[VerificationService] Twilio error - Code: ${error.code}, Message: ${error.message}, Status: ${error.status}`
        );
        return {
          success: false,
          message: `SMS delivery failed: ${error.message}`,
        };
      }

      // Handle network/connection errors
      if (
        error.message?.includes("fetch") ||
        error.message?.includes("network") ||
        error.code === "ECONNREFUSED"
      ) {
        logger.error(
          `[VerificationService] Network/connection error: ${error.message}`
        );
        return {
          success: false,
          message: "Network error. Please check your connection and try again.",
        };
      }

      return {
        success: false,
        message: "Failed to send verification code. Please try again.",
      };
    }
  },

  /**
   * Verify phone number with SMS code
   */
  async verifyPhoneNumber(
    userId: string,
    phoneNumber: string,
    code: string
  ): Promise<{ success: boolean; message: string; user?: any }> {
    logger.info(
      `[VerificationService] Starting verifyPhoneNumber for userId: ${userId}, phone: ${phoneNumber}, code: ${code}`
    );

    try {
      // Find the verification code
      logger.info(
        `[VerificationService] Looking for verification code in database`
      );
      const verificationRecord = await prisma.verificationCode.findFirst({
        where: {
          userId: userId,
          phone: phoneNumber,
          code: code,
          verified: false,
          expiresAt: {
            gt: new Date(),
          },
        },
      });

      if (!verificationRecord) {
        logger.warn(
          `[VerificationService] No valid verification code found for userId: ${userId}, phone: ${phoneNumber}, code: ${code}`
        );

        // Log existing codes for debugging
        const existingCodes = await prisma.verificationCode.findMany({
          where: {
            userId: userId,
            phone: phoneNumber,
          },
          select: {
            id: true,
            code: true,
            verified: true,
            expiresAt: true,
          },
        });

        logger.info(
          `[VerificationService] Existing codes for user: ${JSON.stringify(
            existingCodes
          )}`
        );

        return {
          success: false,
          message: "Invalid or expired verification code",
        };
      }

      logger.info(
        `[VerificationService] Found valid verification code with ID: ${verificationRecord.id}`
      );

      // Mark verification code as used
      logger.info(`[VerificationService] Marking verification code as used`);
      await prisma.verificationCode.update({
        where: {
          id: verificationRecord.id,
        },
        data: {
          verified: true,
        },
      });

      // Update user's phone verification status
      logger.info(`[VerificationService] Updating user verification status`);
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          phoneNumber: phoneNumber,
          phoneVerified: true,
          isVerified: true, // User is now verified
          updatedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          name: true,
          phoneNumber: true,
          phoneVerified: true,
          isVerified: true,
        },
      });

      logger.info(
        `[VerificationService] User updated successfully: ${JSON.stringify(
          updatedUser
        )}`
      );

      // Clean up old verification codes for this user
      const cleanupResult = await prisma.verificationCode.deleteMany({
        where: {
          userId: userId,
        },
      });

      logger.info(
        `[VerificationService] Cleaned up ${cleanupResult.count} verification codes`
      );

      logger.info(
        `[VerificationService] Phone number ${phoneNumber} verified for user ${userId}`
      );

      return {
        success: true,
        message: "Phone number verified successfully",
        user: updatedUser,
      };
    } catch (error: any) {
      logger.error("[VerificationService] Error verifying phone number:", {
        error: error.message,
        stack: error.stack,
        userId,
        phoneNumber,
        code,
      });
      return {
        success: false,
        message: "Failed to verify phone number. Please try again.",
      };
    }
  },

  /**
   * Get user verification status
   */
  async getVerificationStatus(
    userId: string
  ): Promise<{ success: boolean; data?: any; message?: string }> {
    logger.info(
      `[VerificationService] Getting verification status for userId: ${userId}`
    );

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          phoneNumber: true,
          phoneVerified: true,
          isVerified: true,
        },
      });

      if (!user) {
        logger.error(
          `[VerificationService] User not found for userId: ${userId}`
        );
        return {
          success: false,
          message: "User not found",
        };
      }

      logger.info(
        `[VerificationService] Verification status retrieved: phoneNumber=${user.phoneNumber}, phoneVerified=${user.phoneVerified}, isVerified=${user.isVerified}`
      );

      return {
        success: true,
        data: {
          phoneNumber: user.phoneNumber,
          phoneVerified: user.phoneVerified,
          isVerified: user.isVerified,
        },
      };
    } catch (error: any) {
      logger.error("[VerificationService] Error getting verification status:", {
        error: error.message,
        stack: error.stack,
        userId,
      });
      return {
        success: false,
        message: "Failed to get verification status",
      };
    }
  },

  /**
   * Clean up expired verification codes (can be called by cron job)
   */
  async cleanupExpiredCodes(): Promise<void> {
    try {
      const result = await prisma.verificationCode.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });

      logger.info(
        `[VerificationService] Cleaned up ${result.count} expired verification codes`
      );
    } catch (error: any) {
      logger.error(
        "[VerificationService] Error cleaning up expired codes:",
        error
      );
    }
  },
};
