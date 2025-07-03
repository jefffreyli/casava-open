import { useState, useCallback, useRef } from "react";
import { Listing } from "@/types";

const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";
const API_BASE = IS_DEV ? "/api/backend" : PROD_API_URL;

export interface UserPreferences {
  budget: {
    min: number;
    max: number;
  };
  bedrooms: number;
  bathrooms: number;
  city: string;
  lifestyle?: string[];
  priorities?: string[];
  move_in_date?: string;
  duration?: string;
  additional_requirements?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  listings?: Listing[];
  suggestedQuestions?: string[];
}

export interface ChatResponse {
  message: string;
  listings: Listing[];
  suggestedQuestions?: string[];
  timestamp: string;
}

interface UseChatOptions {
  sessionId: string;
  preferences: UserPreferences;
  onError?: (error: string) => void;
}

export function useChat({ sessionId, preferences, onError }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isConnected] = useState(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string, useStreaming = false) => {
      if (!content.trim() || isLoading) return;

      const handleRegularResponse = async (
        content: string,
        abortController: AbortController
      ) => {
        const response = await fetch(`${API_BASE}/chat/message`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include", // Include cookies for authentication
          body: JSON.stringify({
            message: content,
            sessionId,
            preferences,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || `HTTP ${response.status}`);
        }

        const result = await response.json();
        const chatResponse: ChatResponse = result.data;

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: chatResponse.message,
          timestamp: new Date(chatResponse.timestamp),
          listings: chatResponse.listings,
          suggestedQuestions: chatResponse.suggestedQuestions,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      };

      const handleStreamingResponse = async (
        content: string,
        abortController: AbortController
      ) => {
        const response = await fetch(`${API_BASE}/chat/stream`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include", // Include cookies for authentication
          body: JSON.stringify({
            message: content,
            sessionId,
            preferences,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || `HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("No response stream");
        }

        const decoder = new TextDecoder();
        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: "",
          timestamp: new Date(),
        };

        // Add the message immediately so we can update it
        setMessages((prev) => [...prev, assistantMessage]);

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n");

            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const data = JSON.parse(line.slice(6));

                  if (data.type === "start") {
                    // Update message to show processing
                    setMessages((prev) =>
                      prev.map((msg) =>
                        msg.id === assistantMessage.id
                          ? { ...msg, content: data.message }
                          : msg
                      )
                    );
                  } else if (data.type === "complete") {
                    // Update with final response
                    const finalData = data.data as ChatResponse;
                    setMessages((prev) =>
                      prev.map((msg) =>
                        msg.id === assistantMessage.id
                          ? {
                              ...msg,
                              content: finalData.message,
                              listings: finalData.listings,
                              suggestedQuestions: finalData.suggestedQuestions,
                              timestamp: new Date(finalData.timestamp),
                            }
                          : msg
                      )
                    );
                  } else if (data.type === "error") {
                    throw new Error(data.error);
                  }
                } catch {
                  console.warn("Failed to parse SSE data:", line);
                }
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
      };

      // Cancel any ongoing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: content.trim(),
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      try {
        abortControllerRef.current = new AbortController();

        if (useStreaming) {
          await handleStreamingResponse(content, abortControllerRef.current);
        } else {
          await handleRegularResponse(content, abortControllerRef.current);
        }
      } catch (error: unknown) {
        if (error !== "AbortError") {
          console.error("Chat error:", error);
          const errorMessage =
            error instanceof Error ? error.message : "Failed to send message";
          onError?.(errorMessage);

          // Add error message to chat
          const errorChatMessage: ChatMessage = {
            id: `error-${Date.now()}`,
            role: "assistant",
            content:
              "I'm sorry, I'm having trouble processing your request right now. Please try again in a moment.",
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errorChatMessage]);
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [sessionId, preferences, isLoading, onError]
  );

  const clearConversation = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/chat/history/${sessionId}`, {
        method: "DELETE",
      });
      setMessages([]);
    } catch (error) {
      console.error("Failed to clear conversation:", error);
      onError?.("Failed to clear conversation");
    }
  }, [sessionId, onError]);

  const retryLastMessage = useCallback(() => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((msg) => msg.role === "user");

    if (lastUserMessage) {
      // Remove messages after the last user message
      const lastUserIndex = messages.findIndex(
        (msg) => msg.id === lastUserMessage.id
      );
      setMessages((prev) => prev.slice(0, lastUserIndex + 1));
      sendMessage(lastUserMessage.content);
    }
  }, [messages, sendMessage]);

  const addWelcomeMessage = useCallback((welcomeText: string) => {
    const welcomeMessage: ChatMessage = {
      id: "welcome",
      role: "assistant",
      content: welcomeText,
      timestamp: new Date(),
    };
    setMessages([welcomeMessage]);
  }, []);

  return {
    messages,
    isLoading,
    isConnected,
    sendMessage,
    clearConversation,
    retryLastMessage,
    addWelcomeMessage,
  };
}
