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
import { useSession } from "next-auth/react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface ChatInterfaceProps {
  topListings: Listing[];
  preferences: any;
  onRefinePreferences: () => void;
}

export function ChatInterface({
  topListings,
  preferences,
  onRefinePreferences,
}: ChatInterfaceProps) {
  const { data: session } = useSession();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello! Based on your preferences, I believe these three listings are your strongest matches. Let's analyze them. You can ask me to compare them, or scroll down to pin other options.`,
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  // Simple mock responses for POC
  const getMockResponse = (userInput: string): string => {
    const input = userInput.toLowerCase();

    if (
      input.includes("price") ||
      input.includes("cost") ||
      input.includes("budget")
    ) {
      return "Looking at your top 3 listings, here's the price breakdown:\n\n• Capitol Hill Studio: $1,800/month (utilities included)\n• Amazon Area 1BR: $2,400/month (utilities separate)\n• Fremont Shared House: $1,200/month (utilities included)\n\nThe Fremont option offers the best value, while the Amazon location provides premium amenities.";
    }

    if (
      input.includes("location") ||
      input.includes("neighborhood") ||
      input.includes("area")
    ) {
      return "Each location has unique advantages:\n\n• Capitol Hill: Vibrant nightlife, walkable, great restaurants\n• South Lake Union: Tech hub, close to Amazon, modern amenities\n• Fremont: Artistic community, dog-friendly, more affordable\n\nBased on your preferences, which neighborhood appeals most to you?";
    }

    if (input.includes("compare") || input.includes("difference")) {
      return "Here's a quick comparison of your top matches:\n\n**Best Value**: Fremont house at $1,200 with utilities\n**Best Commute**: Amazon area at $2,400 for tech workers\n**Best Lifestyle**: Capitol Hill at $1,800 for social scene\n\nWould you like me to dive deeper into any specific aspect?";
    }

    if (
      input.includes("commute") ||
      input.includes("transport") ||
      input.includes("transit")
    ) {
      return "Transportation analysis:\n\n• Capitol Hill: Excellent bus connections, walkable to downtown\n• Amazon Area: Walking distance to major tech offices\n• Fremont: More residential, but good bus routes to downtown\n\nWhat's your primary commute destination?";
    }

    // Default response
    return "I can help you analyze these listings in detail. I can compare prices, discuss neighborhood benefits, evaluate commute times, or highlight specific amenities. What aspect interests you most?";
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = inputValue;
    setInputValue("");
    setIsLoading(true);

    // Simulate thinking time
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 + Math.random() * 1000)
    );

    const assistantMessage: ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: "assistant",
      content: getMockResponse(currentInput),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, assistantMessage]);
    setIsLoading(false);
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
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-orange-600" />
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
          ))}

          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-orange-600" />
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
            placeholder="Ask about pricing, locations, or comparisons..."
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
        </div>
      </div>
    </Card>
  );
}
