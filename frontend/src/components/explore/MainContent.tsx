import { Listing } from "@/types/listing";
import { ListingTabView } from "./ListingTabView";

interface MainContentProps {
  listings: Listing[];
  isLoading: boolean;
}

export function MainContent({ listings, isLoading }: MainContentProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <ListingTabView listings={listings} isLoading={isLoading} />
    </div>
  );
}
