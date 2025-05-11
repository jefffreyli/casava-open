import { Button } from "@/components/ui/button";

interface ErrorDisplayProps {
  error: string;
  onRetry: () => void;
}

export const ErrorDisplay = ({ error, onRetry }: ErrorDisplayProps) => {
  return (
    <div className="bg-white p-4 rounded-lg border border-red-300 text-red-600">
      <p>{error}</p>
      <Button onClick={onRetry} className="mt-2" variant="outline" size="sm">
        Try Again
      </Button>
    </div>
  );
};
