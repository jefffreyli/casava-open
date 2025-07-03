export enum FeedbackType {
  BUG = "BUG",
  SUGGESTION = "SUGGESTION",
}

export enum FeedbackStatus {
  PENDING = "PENDING",
  REVIEWED = "REVIEWED",
  RESOLVED = "RESOLVED",
  DISMISSED = "DISMISSED",
}

export interface Feedback {
  id: string;
  type: FeedbackType;
  email?: string;
  description: string;
  userId?: string;
  status: FeedbackStatus;
  page?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name?: string;
    email?: string;
  };
}

export interface CreateFeedbackData {
  type: FeedbackType;
  email?: string;
  description: string;
  page?: string;
}
