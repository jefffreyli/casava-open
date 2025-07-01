import { FeedbackType } from "@/types/feedback";

const API_BASE_URL = "/api/backend";

export interface SubmitFeedbackRequest {
  type: FeedbackType;
  email?: string;
  description: string;
  page?: string;
}

export interface FeedbackResponse {
  id: string;
  type: FeedbackType;
  status: string;
  createdAt: string;
}

export interface SubmitFeedbackResponse {
  success: boolean;
  feedback: FeedbackResponse;
  message: string;
}

export async function submitFeedback(
  data: SubmitFeedbackRequest
): Promise<SubmitFeedbackResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.error || `HTTP error! status: ${response.status}`
      );
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Error submitting feedback:", error);
    throw error;
  }
}
