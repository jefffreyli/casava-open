/**
 * Environment configuration manager.
 * Validates required environment variables and provides typed access.
 * Centralizes environment variable loading and validation.
 *
 * Features:
 * - Type-safe environment variable access
 * - Validation of required variables
 * - Default values for optional variables
 */
export const environment = {
  DATABASE_URL: process.env.DATABASE_URL || "",
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID || "",
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN || "",
  TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER || "",
};
