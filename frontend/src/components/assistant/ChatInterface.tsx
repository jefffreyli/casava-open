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
  ArrowPathIcon,
} from "@heroicons/react/24/outline";
import { useSession } from "next-auth/react";
import { useChat, UserPreferences } from "@/hooks/useChat";
import { ListingCarousel } from "./ListingCarousel";
import { toast } from "sonner";

interface ChatInterfaceProps {
  topListings: Listing[];
  preferences: UserPreferences;
  onRefinePreferences: () => void;
  onSaveListing?: (listing: Listing) => void;
  savedListingIds?: string[];
}

export function ChatInterface({
  topListings,
  preferences,
  onRefinePreferences,
  onSaveListing,
  savedListingIds = [],
}: ChatInterfaceProps) {
  const { data: session } = useSession();
  const [inputValue, setInputValue] = useState("");
  const [useStreaming, setUseStreaming] = useState(true);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Generate a unique session ID for this chat
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

  const {
    messages,
    isLoading,
    sendMessage,
    retryLastMessage,
    addWelcomeMessage,
  } = useChat({
    sessionId,
    preferences,
    onError: (error) => {
      toast.error("Chat Error", {
        description: error,
      });
    },
  });

  // Initialize welcome message
  useEffect(() => {
    if (messages.length === 0) {
      addWelcomeMessage(
        `Hello! Based on your preferences, I've found some great sublet options for you. I can help you compare listings, analyze neighborhoods, discuss pricing, or answer any specific questions about these properties. What would you like to know?`
      );
    }
  }, [messages.length, addWelcomeMessage]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const currentInput = inputValue;
    setInputValue("");
    await sendMessage(currentInput, useStreaming);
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
    <Card className="h-[600px] flex flex-col">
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
      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-4">
          {messages.map((message) => (
            <div key={message.id} className="space-y-3">
              <div
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <SparklesIcon className="w-4 h-4 text-orange-600" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] ${
                    message.role === "user"
                      ? "bg-primary text-white"
                      : "bg-gray-100 text-gray-900"
                  } rounded-lg px-4 py-2`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <p
                    className={`text-xs mt-1 ${
                      message.role === "user" ? "text-white/70" : "text-gray-500"
                    }`}
                  >
                    {formatTime(message.timestamp)}
                  </p>
                </div>

                {message.role === "user" && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <UserIcon className="w-4 h-4 text-primary" />
                  </div>
                )}
              </div>

              {/* Render listings for assistant messages */}
              {message.role === "assistant" && message.listings && message.listings.length > 0 && (
                <div className="ml-11">
                  <ListingCarousel
                    listings={message.listings}
                    title="Recommended Listings"
                    compact={true}
                    onSaveListing={onSaveListing}
                    savedListingIds={savedListingIds}
                  />
                </div>
              )}

              {/* Render suggested questions */}
              {message.role === "assistant" && message.suggestedQuestions && message.suggestedQuestions.length > 0 && (
                <div className="ml-11">
                  <div className="flex flex-wrap gap-2">
                    {message.suggestedQuestions.map((question, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                          setInputValue(question);
                          setTimeout(() => handleSendMessage(), 100);
                        }}
                        disabled={isLoading}
                      >
                        {question}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center">
                <SparklesIcon className="w-4 h-4 text-orange-600" />
              </div>
              <div className="bg-gray-100 rounded-lg px-4 py-2">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Chat Input */}
      <div className="p-4 border-t">
        <div className="flex gap-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about pricing, locations, amenities, or anything else..."
            className="flex-1"
            disabled={isLoading}
          />
          <Button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading}
            size="icon"
          >
            <PaperAirplaneIcon className="w-4 h-4" />
          </Button>
          {messages.length > 1 && (
            <Button
              onClick={retryLastMessage}
              disabled={isLoading}
              variant="outline"
              size="icon"
              title="Retry last message"
            >
              <ArrowPathIcon className="w-4 h-4" />
            </Button>
          )}
        </div>
        
        {/* Quick options */}
        <div className="flex flex-wrap gap-2 mt-2">
          {[
            "Compare these listings",
            "What's the best value?",
            "Tell me about neighborhoods",
            "Show me more options",
          ].map((suggestion) => (
            <Button
              key={suggestion}
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => {
                setInputValue(suggestion);
                setTimeout(() => handleSendMessage(), 100);
              }}
              disabled={isLoading}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}
