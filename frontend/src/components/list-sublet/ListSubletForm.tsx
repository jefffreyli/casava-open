"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/NeonAuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  PlusIcon,
  MinusIcon,
  SparklesIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import useFeeds from "@/hooks/useFeeds";

// Form data interface
interface ListingFormData {
  title: string;
  price: string;
  priceType: "month" | "day";
  priceNegotiable: boolean;
  availableFrom: string;
  availableTo: string;
  address: string;
  addressData: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  } | null;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  customAmenity: string;
  images: File[];
  description: string;
  contactMethod: string;
  contactInfo: string;
}

// Common amenities list
const COMMON_AMENITIES = [
  "Furnished",
  "Parking",
  "Air Conditioning",
  "Laundry",
  "WiFi",
  "Utilities Included",
  "Pet Friendly",
  "Gym",
  "Pool",
  "Balcony",
];

export function ListSubletForm() {
  const { user, status } = useAuth();
  const router = useRouter();
  const { feeds } = useFeeds();
  // const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<ListingFormData>({
    title: "",
    price: "",
    priceType: "month",
    priceNegotiable: false,
    availableFrom: "",
    availableTo: "",
    address: "",
    addressData: null,
    bedrooms: 1,
    bathrooms: 1,
    amenities: [],
    customAmenity: "",
    images: [],
    description: "",
    contactMethod: "",
    contactInfo: "",
  });

  // Add state for natural language input
  const [naturalInput, setNaturalInput] = useState("");
  const [isAutofilling, setIsAutofilling] = useState(false);

  // Handle input changes
  const handleInputChange = (
    field: keyof ListingFormData,
    value: string | number | boolean | string[]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  // Handle amenity toggle
  const handleAmenityToggle = (amenity: string) => {
    setFormData((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter((a) => a !== amenity)
        : [...prev.amenities, amenity],
    }));
  };
 
  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    } else if (formData.title.length < 3) {
      newErrors.title = "Title must be at least 3 characters";
    } else if (formData.title.length > 100) {
      newErrors.title = "Title must be less than 100 characters";
    }

    if (!formData.price.trim()) {
      newErrors.price = "Price is required";
    } else if (isNaN(Number(formData.price)) || Number(formData.price) <= 0) {
      newErrors.price = "Price must be a positive number";
    }

    if (!formData.availableFrom) {
      newErrors.availableFrom = "Available from date is required";
    }

    if (!formData.availableTo) {
      newErrors.availableTo = "Available to date is required";
    } else if (
      formData.availableFrom &&
      new Date(formData.availableTo) <= new Date(formData.availableFrom)
    ) {
      newErrors.availableTo = "To date must be after From date";
    }

    if (!formData.contactMethod) {
      newErrors.contactMethod = "Contact method is required";
    }

    if (
      formData.contactMethod &&
      formData.contactMethod !== "other" &&
      !formData.contactInfo.trim()
    ) {
      newErrors.contactInfo =
        "Contact information is required for the selected method";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Helper function to extract numeric price
  const extractPriceNumber = (price: string | undefined): string => {
    if (!price) return "";
    const matches = price.match(/\d+/);
    return matches ? matches[0] : "";
  };

  // Helper function to format date to YYYY-MM-DD
  const formatDate = (date: string | Date | undefined): string => {
    if (!date) return "";
    const d = new Date(date);
    return d.toISOString().split("T")[0];
  };

  // Function to handle natural language autofill
  const handleAutofill = async () => {
    if (!naturalInput.trim()) {
      toast.error("Please enter a description of your listing");
      return;
    }

    if (status !== "authenticated" || !user) {
      toast.error("Please sign in to use autofill");
      return;
    }

    setIsAutofilling(true);
    try {
      const response = await fetch(`/api/backend/listings/parse`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          description: naturalInput,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to parse listing details");
      }

      const data = await response.json();
      const listing = data.listing;

      // Update form data with parsed information
      setFormData((prev) => ({
        ...prev,
        title: listing.title || prev.title,
        price: extractPriceNumber(listing.price) || prev.price,
        priceType: listing.price?.toLowerCase().includes("month")
          ? "month"
          : "day",
        priceNegotiable:
          listing.price?.toLowerCase().includes("negotiable") ||
          prev.priceNegotiable,
        availableFrom: formatDate(listing.availableFrom) || prev.availableFrom,
        availableTo: formatDate(listing.availableTo) || prev.availableTo,
        address: listing.address?.street || prev.address,
        addressData: {
          ...prev.addressData,
          street: listing.address?.street || prev.addressData?.street,
          city: listing.address?.city || prev.addressData?.city,
          state: listing.address?.state || prev.addressData?.state,
          postalCode:
            listing.address?.postalCode || prev.addressData?.postalCode,
          country: listing.address?.country || prev.addressData?.country,
        },
        bedrooms: listing.rooms || prev.bedrooms,
        bathrooms: listing.bathrooms || prev.bathrooms,
        amenities: listing.amenities || prev.amenities,
        description: listing.description || prev.description,
        contactMethod: listing.contactMethod || prev.contactMethod,
      }));

      toast.success("Successfully filled form from your description!");
    } catch (error) {
      console.error("Error autofilling form:", error);
      toast.error(
        "Failed to parse your description. Please try again or fill the form manually."
      );
    } finally {
      setIsAutofilling(false);
    }
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      // Scroll to first error
      const firstErrorField = Object.keys(errors)[0];
      const element = document.querySelector(`[name="${firstErrorField}"]`);
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setIsSubmitting(true);

    try {
      // Get the user's first feed ID (or create one if none exists)
      let feedId = feeds?.[0]?.id;

      if (!feedId) {
        // Create a default feed for the user
        const feedResponse = await fetch("/api/backend/feeds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: `${user?.name || "User"}'s Listings`,
            destination:
              formData.address.split(",")[1]?.trim() || "Unknown City",
          }),
        });

        if (!feedResponse.ok) {
          throw new Error("Failed to create feed");
        }

        const feedData = await feedResponse.json();
        feedId = feedData.id;
      }

      // Mock address parsing (in real implementation, this would use Google Places API)
      const addressParts = formData.address
        .split(",")
        .map((part) => part.trim());
      const mockAddressData = {
        street: addressParts[0] || formData.address,
        city: addressParts[1] || "Unknown City",
        state: addressParts[2] || "Unknown State",
        postalCode: "00000",
        country: "USA",
      };

      // Prepare listing data
      const listingData = {
        casavaId: `user-listing-${Date.now()}-${Math.random()
          .toString(36)
          .substr(2, 9)}`,
        sourceId: `user-${user?.id}-${Date.now()}`,
        title: formData.title,
        description:
          formData.description || `${formData.title} - Available for sublet`,
        address: mockAddressData,
        price: `$${formData.price}/${formData.priceType}${
          formData.priceNegotiable ? " (Negotiable)" : ""
        }`,
        availableFrom: new Date(formData.availableFrom).toISOString(),
        availableTo: new Date(formData.availableTo).toISOString(),
        rooms: formData.bedrooms,
        bathrooms: formData.bathrooms,
        amenities: formData.amenities,
        contactMethod: formData.contactMethod.toUpperCase(),
        images: [], // TODO: Handle image upload to cloud storage
        parking: formData.amenities.includes("Parking"),
        genderPreference: null,
        postTime: new Date().toISOString(),
        postUrl: `${window.location.origin}/listing/${feedId}/${Date.now()}`,
        source: "USER",
        intent: "OFFERING",
        isSubleaseListing: true,
        feedId: feedId,
      };

      // Submit to backend
      const response = await fetch("/api/backend/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(listingData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create listing");
      }

      const createdListing = await response.json();

      // Redirect to success page
      router.push(`/list-sublet/success?id=${createdListing.id}`);
    } catch (error) {
      console.error("Submission error:", error);
      toast.error(
        `Submission failed. ${
          error instanceof Error ? error.message : "Please try again."
        }`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-7xl mx-auto">
      {/* Natural Language Input Section */}
      <div className="bg-white border border-blue-100 rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between gap-6">
          <div className="flex-1">
            <textarea
              value={naturalInput}
              onChange={(e) => setNaturalInput(e.target.value)}
              placeholder="Example: I'm subletting my 2 bed, 1 bath apartment in downtown Seattle for $2000/month. Available from June 1st to August 31st. Includes parking, in-unit laundry, and a gym. Contact me via email."
              className="w-full h-24 p-4 border border-blue-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
          <div className="flex-shrink-0">
            <Button
              onClick={handleAutofill}
              disabled={isAutofilling || !naturalInput.trim()}
              className={`px-4 py-2 flex items-center gap-2 transition-all duration-200 ${
                isAutofilling
                  ? "bg-blue-100 text-blue-500"
                  : "bg-blue-500 hover:bg-blue-600 text-white"
              }`}
            >
              <SparklesIcon
                className={`h-4 w-4 ${isAutofilling ? "animate-pulse" : ""}`}
              />
              {isAutofilling ? "Processing..." : "Autofill Form"}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Form Sections in a Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* The Basics */}
          <div className="bg-white rounded-xl p-6 border border-blue-100">
            <h2 className="text-lg text-blue-900 mb-4">The Basics</h2>
            
            {/* Title */}
            <div className="mb-4">
              <Label htmlFor="title" className="text-blue-800 text-sm">
                Title *
              </Label>
              <Input
                id="title"
                name="title"
                placeholder="e.g., Sunny Room in Capitol Hill"
                value={formData.title}
                onChange={(e) => handleInputChange("title", e.target.value)}
                className={`mt-1 rounded-lg bg-white border-blue-200 px-4 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 ${
                  errors.title ? "border-red-500" : ""
                }`}
              />
              {errors.title && (
                <p className="text-sm text-red-600 mt-1">{errors.title}</p>
              )}
            </div>

            {/* Price Section */}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="col-span-2">
                <Label htmlFor="price" className="text-blue-800 text-sm">
                  Price *
                </Label>
                <div className="flex mt-1">
                  <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-blue-200 bg-blue-50 text-blue-600">
                    $
                  </span>
                  <Input
                    id="price"
                    name="price"
                    type="number"
                    placeholder="1500"
                    value={formData.price}
                    onChange={(e) => handleInputChange("price", e.target.value)}
                    className={`rounded-l-none rounded-r-lg bg-white border-blue-200 px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 ${
                      errors.price ? "border-red-500" : ""
                    }`}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="priceType" className="text-blue-800 text-sm">
                  Per
                </Label>
                <Select
                  value={formData.priceType}
                  onValueChange={(value: "month" | "day") =>
                    handleInputChange("priceType", value)
                  }
                >
                  <SelectTrigger className="mt-1 rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Month</SelectItem>
                    <SelectItem value="day">Day</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Dates Section */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="availableFrom" className="text-blue-800 text-sm">
                  From *
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="availableFrom"
                    name="availableFrom"
                    type="date"
                    value={formData.availableFrom}
                    onChange={(e) =>
                      handleInputChange("availableFrom", e.target.value)
                    }
                    className={`rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 ${
                      errors.availableFrom ? "border-red-500" : ""
                    }`}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="availableTo" className="text-blue-800 text-sm">
                  To *
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="availableTo"
                    name="availableTo"
                    type="date"
                    value={formData.availableTo}
                    onChange={(e) =>
                      handleInputChange("availableTo", e.target.value)
                    }
                    className={`rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 ${
                      errors.availableTo ? "border-red-500" : ""
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Location Details */}
          <div className="bg-white rounded-xl p-6 border border-blue-100">
            <h2 className="text-lg text-blue-900 mb-4">Location</h2>
            <div>
              <Label htmlFor="address" className="text-blue-800 text-sm">
                Address
              </Label>
              <div className="relative mt-1">
                <Input
                  id="address"
                  name="address"
                  placeholder="Start typing your address..."
                  value={formData.address}
                  onChange={(e) => handleInputChange("address", e.target.value)}
                  className={`rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 ${
                    errors.address ? "border-red-500" : ""
                  }`}
                />
                <MapPinIcon className="absolute right-3 top-2.5 h-4 w-4 text-blue-400" />
              </div>
              <p className="text-sm text-gray-500 mt-2">Optional: Add your location to help people find your listing</p>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Property Details */}
          <div className="bg-white rounded-xl p-6 border border-blue-100">
            <h2 className="text-lg text-blue-900 mb-4">Property Details</h2>
            
            {/* Rooms */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <Label className="text-blue-800 text-sm">Bedrooms</Label>
                <div className="flex items-center mt-1 space-x-2">
                  <Button
                    type="button"
                    onClick={() =>
                      handleInputChange("bedrooms", Math.max(1, formData.bedrooms - 1))
                    }
                    className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                  >
                    <MinusIcon className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center">{formData.bedrooms}</span>
                  <Button
                    type="button"
                    onClick={() =>
                      handleInputChange("bedrooms", formData.bedrooms + 1)
                    }
                    className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-blue-800 text-sm">Bathrooms</Label>
                <div className="flex items-center mt-1 space-x-2">
                  <Button
                    type="button"
                    onClick={() =>
                      handleInputChange(
                        "bathrooms",
                        Math.max(0.5, formData.bathrooms - 0.5)
                      )
                    }
                    className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                  >
                    <MinusIcon className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center">{formData.bathrooms}</span>
                  <Button
                    type="button"
                    onClick={() =>
                      handleInputChange("bathrooms", formData.bathrooms + 0.5)
                    }
                    className="h-8 w-8 p-0 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Amenities */}
            <div>
              <Label className="text-blue-800 text-sm">Amenities</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {COMMON_AMENITIES.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center space-x-2 bg-white rounded-lg px-3 py-2 border border-blue-200 hover:bg-blue-50 transition-colors"
                  >
                    <Checkbox
                      id={amenity}
                      checked={formData.amenities.includes(amenity)}
                      onCheckedChange={() => handleAmenityToggle(amenity)}
                      className="rounded-md border-blue-300"
                    />
                    <Label
                      htmlFor={amenity}
                      className="text-sm text-gray-700 cursor-pointer"
                    >
                      {amenity}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div className="bg-white rounded-xl p-6 border border-blue-100">
            <h2 className="text-lg text-blue-900 mb-4">Contact Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="contactMethod" className="text-blue-800 text-sm">
                  Contact Method *
                </Label>
                <Select
                  value={formData.contactMethod}
                  onValueChange={(value) =>
                    handleInputChange("contactMethod", value)
                  }
                >
                  <SelectTrigger className="mt-1 rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="phone">Phone/Text</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.contactMethod && formData.contactMethod !== "other" && (
                <div>
                  <Label htmlFor="contactInfo" className="text-blue-800 text-sm">
                    {formData.contactMethod === "email" ? "Email" : "Phone"} *
                  </Label>
                  <Input
                    id="contactInfo"
                    name="contactInfo"
                    type={formData.contactMethod === "email" ? "email" : "tel"}
                    placeholder={
                      formData.contactMethod === "email"
                        ? "your@email.com"
                        : "(555) 123-4567"
                    }
                    value={formData.contactInfo}
                    onChange={(e) =>
                      handleInputChange("contactInfo", e.target.value)
                    }
                    className="mt-1 rounded-lg bg-white border-blue-200 px-3 py-2 text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <div className="mt-6 w-full flex justify-center">
        <Button
          type="submit"
          size="lg"
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-3 px-8 text-lg transition-all duration-200 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 max-w-4xl mx-auto"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
              Posting Your Sublet...
            </>
          ) : (
            "Post My Sublet"
          )}
        </Button>
      </div>
    </form>
  );
}
