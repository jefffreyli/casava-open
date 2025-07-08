import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger.js";
import crypto from "crypto";

const prisma = new PrismaClient();

export interface CreateFeedbackData {
  type: string;
  email?: string;
  description: string;
  userId?: string;
  page?: string;
}

export interface UpdateFeedbackStatusData {
  status: string;
}

export class FeedbackService {
  async createFeedback(data: CreateFeedbackData) {
    try {
      // Validate description length
      if (!data.description || data.description.trim().length === 0) {
        throw new Error("Description is required");
      }

      if (data.description.length > 2000) {
        throw new Error("Description cannot exceed 2000 characters");
      }

      // Validate email format if provided
      if (data.email && data.email.trim().length > 0) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(data.email)) {
          throw new Error("Invalid email format");
        }
      }

      const feedback = await prisma.feedback.create({
        data: {
          id: crypto.randomUUID(),
          type: data.type,
          email: data.email?.trim() || null,
          description: data.description.trim(),
          userId: data.userId || null,
          page: data.page || null,
          status: "PENDING",
          updatedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      logger.info(
        `[FeedbackService] Created feedback ${feedback.id} of type ${feedback.type}`
      );

      return feedback;
    } catch (error) {
      logger.error("[FeedbackService] Error creating feedback:", error);
      throw error;
    }
  }

  async getFeedbackList(
    page: number = 1,
    limit: number = 10,
    status?: string
  ) {
    try {
      const skip = (page - 1) * limit;

      const where = status ? { status } : {};

      const [feedback, total] = await Promise.all([
        prisma.feedback.findMany({
          where,
          skip,
          take: limit,
          orderBy: {
            createdAt: "desc",
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        }),
        prisma.feedback.count({ where }),
      ]);

      return {
        feedback,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      logger.error("[FeedbackService] Error fetching feedback list:", error);
      throw error;
    }
  }

  async updateFeedbackStatus(id: string, data: UpdateFeedbackStatusData) {
    try {
      const feedback = await prisma.feedback.update({
        where: { id },
        data: {
          status: data.status,
          updatedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      logger.info(
        `[FeedbackService] Updated feedback ${id} status to ${data.status}`
      );

      return feedback;
    } catch (error) {
      logger.error(`[FeedbackService] Error updating feedback ${id}:`, error);
      throw error;
    }
  }

  async getFeedbackById(id: string) {
    try {
      const feedback = await prisma.feedback.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      if (!feedback) {
        throw new Error("Feedback not found");
      }

      return feedback;
    } catch (error) {
      logger.error(`[FeedbackService] Error fetching feedback ${id}:`, error);
      throw error;
    }
  }
}

export const feedbackService = new FeedbackService();
