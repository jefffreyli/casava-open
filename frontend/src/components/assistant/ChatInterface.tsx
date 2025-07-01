import React, { useState, useRef, useEffect } from "react";
import { Listing } from "@/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  PaperAirplaneIcon,
  SparklesIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import { useChat, UserPreferences } from "@/hooks/useChat";
import { ListingCarousel } from "./ListingCarousel";
import { toast } from "sonner";

// Simple markdown-like formatting component
const MessageContent = ({ content }: { content: string }) => {
  // Basic markdown formatting
  const formatText = (text: string) => {
    return (
      text
        // Bold **text**
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
        // Italic *text*
        .replace(/\*(.*?)\*/g, "<em>$1</em>")
        // Code `text`
        .replace(
          /`(.*?)`/g,
          '<code class="bg-gray-200 px-1 rounded text-sm">$1</code>'
        )
        // Line breaks
        .replace(/\n/g, "<br />")
    );
  };

  return (
    <div
      className="text-sm whitespace-pre-wrap break-words overflow-wrap-anywhere"
      dangerouslySetInnerHTML={{ __html: formatText(content) }}
    />
  );
};

interface ChatInterfaceProps {
  preferences: UserPreferences | null;
  onRefinePreferences: () => void;
  onSaveListing?: (listing: Listing) => void;
  savedListingIds?: string[];
}

export function ChatInterface({
  preferences,
  onRefinePreferences,
  onSaveListing,
  savedListingIds = [],
}: ChatInterfaceProps) {
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Generate a unique session ID for this chat
  const [sessionId] = useState(
    () => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  );

  // Only use chat hook if preferences are available
  const chatHookResult = useChat({
    sessionId,
    preferences: preferences || {
      budget: { min: 0, max: 3000 },
      bedrooms: 1,
      bathrooms: 1,
      city: "Seattle",
    },
    onError: (error) => {
      toast.error("Chat Error", {
        description: error,
      });
    },
  });

  const { messages, isLoading, sendMessage, addWelcomeMessage } =
    chatHookResult;

  // Initialize welcome message
  useEffect(() => {
    if (messages.length === 0) {
      addWelcomeMessage(
        `Hi! I've found some great sublet options for you. Ask me about listings, neighborhoods, or pricing.`
      );
    }
  }, [messages.length, addWelcomeMessage]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    };

    // Use a timeout to ensure the DOM has updated
    const timeoutId = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timeoutId);
  }, [messages, isLoading]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const currentInput = inputValue;
    setInputValue("");
    await sendMessage(currentInput);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <Card className="h-[600px] flex flex-col shadow-none border border-gray-200">
      {/* Chat Header */}
      <div className="p-4 border-b">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold">Casava Assistant</h2>
        </div>
        <p className="text-sm text-gray-500 mt-1">
          Your personal sublet analysis companion
        </p>
      </div>

      {/* Preferences Summary */}
      {preferences && (
        <div className="px-4 py-3 bg-gray-50 border-b">
          <div className="flex items-center justify-between">
            <div className="text-sm">
              <span className="font-medium">Your preferences:</span>
              <span className="text-gray-600 ml-2">
                {preferences.city && (
                  <>
                    <span className="font-medium text-orange-600">
                      {preferences.city}
                    </span>
                    {" • "}
                  </>
                )}
                ${preferences.budget?.min || 0} - $
                {preferences.budget?.max || 3000}/mo,{" "}
                {preferences.bedrooms || "Any"} bed,{" "}
                {preferences.lifestyle?.join(", ") || "Any lifestyle"}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRefinePreferences}
              className="text-orange-600 hover:text-orange-700"
            >
              Refine
            </Button>
          </div>
        </div>
      )}

      {/* Chat Messages */}
      <ScrollArea className="flex-1 overflow-hidden">
        <div className="p-4 space-y-4">
          {messages.map((message) => (
            <div key={message.id} className="space-y-3">
              <div
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <SparklesIcon className="w-4 h-4 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-lg p-3 break-words ${
                    message.role === "user"
                      ? "bg-orange-500 text-white ml-auto"
                      : "bg-gray-100 text-gray-900"
                  }`}
                >
                  <MessageContent content={message.content} />
                  <div
                    className={`text-xs mt-1 ${
                      message.role === "user"
                        ? "text-orange-100"
                        : "text-gray-500"
                    }`}
                  >
                    {formatTime(message.timestamp)}
                  </div>
                </div>
                {message.role === "user" && (
                  <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                    <UserIcon className="w-4 h-4 text-gray-600" />
                  </div>
                )}
              </div>

              {/* Show listing carousel for assistant messages if there are listings */}
              {message.role === "assistant" &&
                message.listings &&
                message.listings.length > 0 && (
                  <div className="ml-11">
                    <ListingCarousel
                      listings={message.listings}
                      onSaveListing={onSaveListing}
                      savedListingIds={savedListingIds}
                    />
                  </div>
                )}
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
                <SparklesIcon className="w-4 h-4 text-white" />
              </div>
              <div className="bg-gray-100 rounded-lg p-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                </div>
              </div>
            </div>
          )}

          {/* Invisible div for auto-scroll target */}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Chat Input */}
      <div className="p-4 border-t">
        <div className="flex gap-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask me about these listings..."
            className="flex-1"
            disabled={isLoading}
          />
          <Button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            <PaperAirplaneIcon className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Press Enter to send • Shift + Enter for new line
        </p>
      </div>
    </Card>
  );
}
