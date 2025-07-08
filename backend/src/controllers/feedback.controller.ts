import { Request, Response } from "express";
import { BaseController } from "./base.controller.js";
import {
  feedbackService,
  CreateFeedbackData,
  UpdateFeedbackStatusData,
} from "../services/feedback.service.js";
// Removed enums - using string literals instead
import logger from "../utils/logger.js";

export class FeedbackController extends BaseController {
  submitFeedback = this.asyncHandler(async (req: Request, res: Response) => {
    const { type, email, description, page } = req.body;

    // Validate required fields
    this.validateRequiredFields(req.body, ["type", "description"]);

    // Validate feedback type
    if (!['BUG', 'SUGGESTION'].includes(type)) {
      throw new Error("Invalid feedback type. Must be 'BUG' or 'SUGGESTION'");
    }

    // Get user ID if authenticated (optional)
    const userId = req.user?.id || undefined;

    const feedbackData: CreateFeedbackData = {
      type: type as string,
      email,
      description,
      userId,
      page,
    };

    const feedback = await feedbackService.createFeedback(feedbackData);

    this.sendSuccess(
      res,
      {
        feedback: {
          id: feedback.id,
          type: feedback.type,
          status: feedback.status,
          createdAt: feedback.createdAt,
        },
      },
      "Feedback submitted successfully",
      201
    );
  }, "submitting feedback");

  getFeedbackList = this.asyncHandler(async (req: Request, res: Response) => {
    // This endpoint would be for admin use - require authentication
    const userId = this.getUserId(req);

    // TODO: Add admin role check here when role system is implemented

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const status = req.query.status as string | undefined;

    // Validate status if provided
    if (status && !['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'].includes(status)) {
      throw new Error("Invalid status filter");
    }

    const result = await feedbackService.getFeedbackList(page, limit, status);

    this.sendSuccess(res, result, "Feedback list retrieved successfully");
  }, "fetching feedback list");

  updateFeedbackStatus = this.asyncHandler(
    async (req: Request, res: Response) => {
      // This endpoint would be for admin use - require authentication
      const userId = this.getUserId(req);

      // TODO: Add admin role check here when role system is implemented

      const { id } = req.params;
      const { status } = req.body;

      this.validateRequiredFields(req.body, ["status"]);

      // Validate status
      if (!['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'].includes(status)) {
        throw new Error(
          "Invalid status. Must be one of: PENDING, REVIEWED, RESOLVED, DISMISSED"
        );
      }

      const updateData: UpdateFeedbackStatusData = { status };
      const feedback = await feedbackService.updateFeedbackStatus(
        id,
        updateData
      );

      this.sendSuccess(
        res,
        { feedback },
        "Feedback status updated successfully"
      );
    },
    "updating feedback status"
  );

  getFeedbackById = this.asyncHandler(async (req: Request, res: Response) => {
    // This endpoint would be for admin use - require authentication
    const userId = this.getUserId(req);

    // TODO: Add admin role check here when role system is implemented

    const { id } = req.params;
    const feedback = await feedbackService.getFeedbackById(id);

    this.sendSuccess(res, { feedback }, "Feedback retrieved successfully");
  }, "fetching feedback");
}

export const feedbackController = new FeedbackController();
