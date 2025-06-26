import { Button } from "@/components/ui/button";

interface ErrorDisplayProps {
  error: string | { message: string; fileLineRef?: string; location?: any };
  onRetry: () => void;
}

export const ErrorDisplay = ({ error, onRetry }: ErrorDisplayProps) => {
  const errorMessage = typeof error === 'string' ? error : error.message;
  const fileLineRef = typeof error === 'object' ? error.fileLineRef : null;
  
  return (
    <div className="bg-white p-4 rounded-lg border border-red-300 text-red-600">
      <p>{errorMessage}</p>
      {fileLineRef && process.env.NODE_ENV === 'development' && (
        <p className="text-sm mt-1 font-mono text-red-500">
          at {fileLineRef}
        </p>
      )}
      <Button onClick={onRetry} className="mt-2" variant="outline" size="sm">
        Try Again
      </Button>
    </div>
  );
};
