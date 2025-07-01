"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CheckCircleIcon,
  ShareIcon,
  PlusIcon,
  EyeIcon,
} from "@heroicons/react/24/outline";
import { toast } from "sonner";

interface ListingPreview {
  id: string;
  title: string;
  price: string;
  address: {
    city: string;
    state: string;
  };
  availableFrom: string;
  availableTo: string;
  rooms: number;
  bathrooms: number;
}

function ListSubletSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [listing, setListing] = useState<ListingPreview | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const listingId = searchParams.get("id");

  useEffect(() => {
    if (!listingId) {
      router.push("/list-sublet");
      return;
    }

    // Fetch the listing details to show preview
    const fetchListing = async () => {
      try {
        const response = await fetch(`/api/backend/listings/${listingId}`, {
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          setListing({
            id: data.id,
            title: data.title,
            price: data.price,
            address: {
              city: data.addressCity,
              state: data.addressState,
            },
            availableFrom: data.availableFrom,
            availableTo: data.availableTo,
            rooms: data.rooms,
            bathrooms: data.bathrooms,
          });
        }
      } catch (error) {
        console.error("Failed to fetch listing:", error);
        // Still show success page even if preview fails
      } finally {
        setIsLoading(false);
      }
    };

    fetchListing();
  }, [listingId, router]);

  const copyShareLink = async () => {
    const shareUrl = `${window.location.origin}/explore?listing=${listingId}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(
        "Link copied! The listing link has been copied to your clipboard."
      );
    } catch {
      toast.error("Copy failed. Could not copy link. Please try again.");
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto py-16 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg p-8 text-center">
          {/* Success Icon */}
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircleIcon className="h-10 w-10 text-green-600" />
          </div>

          {/* Success Message */}
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Your listing is live!
          </h1>
          <p className="text-lg text-gray-600 mb-8">
            Congratulations! Your sublet has been successfully posted and is now
            visible to potential renters.
          </p>

          {/* Listing Preview */}
          {!isLoading && listing && (
            <div className="bg-gray-50 rounded-lg p-6 mb-8 text-left">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Your Listing Preview
              </h3>

              <div className="space-y-3">
                <h4 className="text-xl font-bold text-gray-900">
                  {listing.title}
                </h4>

                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-lg font-semibold text-primary">
                      {listing.price}
                    </p>
                    <p className="text-gray-600">
                      {listing.address.city}, {listing.address.state}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm text-gray-500">Available</p>
                    <p className="font-medium">
                      {formatDate(listing.availableFrom)} -{" "}
                      {formatDate(listing.availableTo)}
                    </p>
                  </div>
                </div>

                <div className="flex space-x-4 text-sm text-gray-600">
                  <span>
                    {listing.rooms} bed{listing.rooms !== 1 ? "s" : ""}
                  </span>
                  <span>
                    {listing.bathrooms} bath{listing.bathrooms !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Link href="/explore">
                <Button
                  size="lg"
                  className="w-full bg-primary text-white hover:bg-[#B53D04] font-semibold"
                >
                  <EyeIcon className="h-5 w-5 mr-2" />
                  View My Listing
                </Button>
              </Link>

              <Button
                size="lg"
                variant="outline"
                className="w-full font-semibold"
                onClick={copyShareLink}
              >
                <ShareIcon className="h-5 w-5 mr-2" />
                Copy Link to Share
              </Button>
            </div>

            <Link href="/list-sublet">
              <Button
                size="lg"
                variant="outline"
                className="w-full font-semibold"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                List Another Space
              </Button>
            </Link>
          </div>

          {/* Additional Info */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              What happens next?
            </h3>
            <div className="space-y-3 text-left">
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                <p className="text-gray-600">
                  Your listing is now visible to users searching for sublets in
                  your area.
                </p>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                <p className="text-gray-600">
                  Interested renters will contact you using your preferred
                  contact method.
                </p>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                <p className="text-gray-600">
                  You can view and manage your listings from your profile page.
                </p>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex justify-center space-x-6 text-sm">
              <Link
                href="/profile"
                className="text-primary hover:text-[#B53D04] font-medium"
              >
                Manage Listings
              </Link>
              <Link
                href="/explore"
                className="text-primary hover:text-[#B53D04] font-medium"
              >
                Browse Sublets
              </Link>
              <Link
                href="/feeds"
                className="text-primary hover:text-[#B53D04] font-medium"
              >
                Your Locations
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ListSubletSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      }
    >
      <ListSubletSuccessContent />
    </Suspense>
  );
}
