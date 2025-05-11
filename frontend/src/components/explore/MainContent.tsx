import { ListingTabView } from "@/components/listings/ListingTabView";
import { ComparisonBar } from "@/components/ComparisonBar";
import { ErrorDisplay } from "./ErrorDisplay";
import { Listing } from "@/types";

interface MainContentProps {
  listings: Listing[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onCompareClick: () => void;
}

export const MainContent = ({
  listings,
  isLoading,
  error,
  onRefresh,
  onCompareClick,
}: MainContentProps) => {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {error ? (
        <ErrorDisplay error={error} onRetry={onRefresh} />
      ) : (
        <ListingTabView
          listings={listings}
          isLoading={isLoading}
          onRefresh={onRefresh}
        />
      )}
      <ComparisonBar onCompare={onCompareClick} />
    </div>
  );
};
