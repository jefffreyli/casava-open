"use client";

import * as React from "react";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Send, Bug, Lightbulb } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FeedbackType } from "@/types/feedback";
import { submitFeedback } from "@/lib/feedback-api-client";
import { toast } from "sonner";

const FeedbackModal: React.FC = () => {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<FeedbackType>(
    FeedbackType.SUGGESTION
  );
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await submitFeedback({
        type: feedbackType,
        email: email.trim() || undefined,
        description: description.trim(),
        page: pathname,
      });

      // Reset form and close modal
      setEmail("");
      setDescription("");
      setIsOpen(false);

      // Show success notification
      toast.success(
        "Feedback submitted successfully! Thank you for helping us improve."
      );
    } catch (error) {
      console.error("Error submitting feedback:", error);
      toast.error("Failed to submit feedback. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-6 left-6 z-50">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button
            size="icon"
            className="h-12 w-12 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 bg-primary hover:bg-primary-dark"
            aria-label="Send feedback"
          >
            <Bug className="h-5 w-5" />
          </Button>
        </DialogTrigger>

        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Feedback</DialogTitle>
            <DialogDescription>
              Help us improve by sharing your thoughts or reporting issues.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Feedback Type Selection */}
            <div className="space-y-2">
              <Label>Feedback Type</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={
                    feedbackType === FeedbackType.SUGGESTION
                      ? "default"
                      : "outline"
                  }
                  size="sm"
                  onClick={() => setFeedbackType(FeedbackType.SUGGESTION)}
                  className="flex items-center gap-2"
                >
                  <Lightbulb className="h-4 w-4" />
                  Suggestion
                </Button>
                <Button
                  type="button"
                  variant={
                    feedbackType === FeedbackType.BUG ? "default" : "outline"
                  }
                  size="sm"
                  onClick={() => setFeedbackType(FeedbackType.BUG)}
                  className="flex items-center gap-2"
                >
                  <Bug className="h-4 w-4" />
                  Bug Report
                </Button>
              </div>
            </div>

            {/* Email Input */}
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">
                {feedbackType === FeedbackType.BUG
                  ? "Describe the issue"
                  : "Your feedback"}
              </Label>
              <Textarea
                id="description"
                placeholder={
                  feedbackType === FeedbackType.BUG
                    ? "Please describe what happened and what you expected..."
                    : "Share your thoughts on how we can improve..."
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                rows={4}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !description.trim()}
                className="flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send Feedback
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FeedbackModal;
