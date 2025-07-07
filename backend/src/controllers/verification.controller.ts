/**
 * Verification controller for handling phone number verification endpoints
 */
import { Request, Response, NextFunction } from "express";
import { verificationService } from "../services/verification.service.js";
import { BaseController } from "./base.controller.js";
import logger from "../utils/logger.js";

export class VerificationController extends BaseController {
  /**
   * Send SMS verification code to phone number
   * POST /api/verification/send-code
   */
  async sendVerificationCode(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { phoneNumber } = req.body;

      if (!phoneNumber) {
        res.status(400).json({
          success: false,
          message: "Phone number is required",
        });
        return;
      }

      logger.info(
        `[VerificationController] Sending verification code to ${phoneNumber} for user ${userId}`
      );

      const result = await verificationService.sendVerificationCode(
        userId,
        phoneNumber
      );

      res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      logger.error(
        "[VerificationController] Error in sendVerificationCode:",
        error
      );
      next(error);
    }
  }

  /**
   * Verify phone number with SMS code
   * POST /api/verification/verify-phone
   */
  async verifyPhoneNumber(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = this.getUserId(req);
      const { phoneNumber, code } = req.body;

      if (!phoneNumber || !code) {
        res.status(400).json({
          success: false,
          message: "Phone number and verification code are required",
        });
        return;
      }

      logger.info(
        `[VerificationController] Verifying phone number ${phoneNumber} for user ${userId}`
      );

      const result = await verificationService.verifyPhoneNumber(
        userId,
        phoneNumber,
        code
      );

      res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      logger.error(
        "[VerificationController] Error in verifyPhoneNumber:",
        error
      );
      next(error);
    }
  }

  /**
   * Get user verification status
   * GET /api/verification/status
   */
  async getVerificationStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = this.getUserId(req);

      logger.info(
        `[VerificationController] Getting verification status for user ${userId}`
      );

      const result = await verificationService.getVerificationStatus(userId);

      res.status(result.success ? 200 : 404).json(result);
    } catch (error) {
      logger.error(
        "[VerificationController] Error in getVerificationStatus:",
        error
      );
      next(error);
    }
  }
}

// Export controller instance
export const verificationController = new VerificationController();
