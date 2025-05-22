import { Listing } from "@/types/listing";
import { ListingCard } from "./listings/ListingCard";

function LoadingState() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-gray-500">
      <p className="text-lg">No listings found</p>
    </div>
  );
}

interface ListingTabViewProps {
  listings: Listing[];
  isLoading: boolean;
}

export function ListingTabView({ listings, isLoading }: ListingTabViewProps) {
  if (isLoading) {
    return <LoadingState />;
  }

  if (listings.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {listings.map((listing) => (
        <ListingCard key={listing.id} listing={listing} position="middle" />
      ))}
    </div>
  );
}
