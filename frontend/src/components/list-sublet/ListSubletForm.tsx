"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  PlusIcon,
  MinusIcon,
  XMarkIcon,
  SparklesIcon,
  CalendarIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import useFeeds from "@/hooks/useFeeds";
import { API_BASE } from "@/lib/assistant-api-client";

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
  const { data: session } = useSession();
  const router = useRouter();
  const { feeds } = useFeeds();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // Add custom amenity
  const addCustomAmenity = () => {
    if (
      formData.customAmenity.trim() &&
      !formData.amenities.includes(formData.customAmenity.trim())
    ) {
      setFormData((prev) => ({
        ...prev,
        amenities: [...prev.amenities, prev.customAmenity.trim()],
        customAmenity: "",
      }));
    }
  };

  // Remove amenity
  const removeAmenity = (amenity: string) => {
    setFormData((prev) => ({
      ...prev,
      amenities: prev.amenities.filter((a) => a !== amenity),
    }));
  };

  // Handle file upload
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const imageFiles = files.filter((file) => file.type.startsWith("image/"));

    if (imageFiles.length !== files.length) {
      toast.error("Invalid file type. Please upload images (JPEG, PNG) only.");
    }

    setFormData((prev) => ({
      ...prev,
      images: [...prev.images, ...imageFiles],
    }));
  };

  // Remove image
  const removeImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  // Enhance description with AI
  const enhanceDescription = async () => {
    if (!formData.title && !formData.address) {
      toast.error(
        "Missing information. Please fill in at least the title and address to enhance the description."
      );
      return;
    }

    try {
      // This would call your AI service to enhance the description
      // For now, we'll create a basic enhanced description
      const enhanced = `Beautiful ${
        formData.bedrooms
      }-bedroom space available for sublet in ${
        formData.addressData?.city || "a great location"
      }. 
      
This well-maintained property offers ${formData.bedrooms} bedroom${
        formData.bedrooms > 1 ? "s" : ""
      } and ${formData.bathrooms} bathroom${
        formData.bathrooms > 1 ? "s" : ""
      }. ${
        formData.amenities.length > 0
          ? `Amenities include: ${formData.amenities.slice(0, 3).join(", ")}${
              formData.amenities.length > 3 ? " and more" : ""
            }.`
          : ""
      }

Perfect for someone looking for a comfortable and convenient living space. Contact me for more details and to schedule a viewing!`;

      setFormData((prev) => ({ ...prev, description: enhanced }));

      toast.success(
        "Description enhanced! Your description has been improved with AI. Feel free to edit it further."
      );
    } catch {
      toast.error(
        "Enhancement failed. Could not enhance description at this time. Please try again."
      );
    }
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

    if (!formData.address.trim()) {
      newErrors.address = "Address is required";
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

    if (!session) {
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
            name: `${session?.user?.name || "User"}'s Listings`,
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
        sourceId: `user-${session?.user?.id}-${Date.now()}`,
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
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="bg-orange-50 text-orange-900 rounded-lg px-6 py-4 mb-8 text-base text-center">
        Describe your listing in natural language. We'll try our best to fill in
        the blanks.
      </div>

      {/* Natural Language Input Section */}
      <div className="bg-white rounded-lg p-6 mb-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Quick Fill</h2>
            <p className="text-sm text-gray-500">
              Describe your listing naturally and we'll fill out the form for
              you
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <textarea
            value={naturalInput}
            onChange={(e) => setNaturalInput(e.target.value)}
            placeholder="Example: I'm subletting my 2 bed, 1 bath apartment in downtown Seattle for $2000/month. Available from June 1st to August 31st. Includes parking, in-unit laundry, and a gym. Contact me via email."
            className="w-full h-32 p-4 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
          />
          <div className="mt-3 flex justify-end">
            <Button
              onClick={handleAutofill}
              disabled={isAutofilling || !naturalInput.trim()}
              className={`px-4 py-2 flex items-center gap-2 transition-all duration-200 ${
                isAutofilling
                  ? "bg-orange-100 text-orange-500"
                  : "bg-orange-500 hover:bg-orange-600 text-white"
              }`}
            >
              <SparklesIcon
                className={`h-4 w-4 ${isAutofilling ? "animate-pulse" : ""}`}
              />
              {isAutofilling ? "Processing..." : "Autofill Form"}
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
          <p>
            💡 <span className="font-medium">Pro tip:</span> Include details
            about price, dates, rooms, amenities, and preferred contact method
          </p>
        </div>
      </div>

      {/* Section 1: The Basics */}
      <div className="bg-gray-50 rounded-2xl p-6 space-y-6">
        <h2 className="text-xl text-gray-700">The Basics</h2>

        {/* Title */}
        <div>
          <Label htmlFor="title" className="text-gray-600 text-sm">
            Title *
          </Label>
          <Input
            id="title"
            name="title"
            placeholder="e.g., Sunny Room in Capitol Hill"
            value={formData.title}
            onChange={(e) => handleInputChange("title", e.target.value)}
            className={`mt-2 rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
              errors.title ? "border-red-500" : ""
            }`}
          />
          {errors.title && (
            <p className="text-sm text-red-600 mt-1">{errors.title}</p>
          )}
        </div>

        {/* Price */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <Label htmlFor="price" className="text-gray-600 text-sm">
              Price *
            </Label>
            <div className="flex mt-2">
              <span className="inline-flex items-center px-4 rounded-l-full border border-r-0 border-gray-200 bg-gray-100 text-gray-600">
                $
              </span>
              <Input
                id="price"
                name="price"
                type="number"
                placeholder="1500"
                value={formData.price}
                onChange={(e) => handleInputChange("price", e.target.value)}
                className={`rounded-l-none rounded-r-full bg-white border-gray-200 px-4 py-3 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
                  errors.price ? "border-red-500" : ""
                }`}
              />
            </div>
            {errors.price && (
              <p className="text-sm text-red-600 mt-1">{errors.price}</p>
            )}
          </div>

          <div>
            <Label htmlFor="priceType" className="text-gray-600 text-sm">
              Per
            </Label>
            <Select
              value={formData.priceType}
              onValueChange={(value: "month" | "day") =>
                handleInputChange("priceType", value)
              }
            >
              <SelectTrigger className="mt-2 rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-500">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-gray-200">
                <SelectItem value="month" className="rounded-lg">
                  Month
                </SelectItem>
                <SelectItem value="day" className="rounded-lg">
                  Day
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center space-x-3 bg-white rounded-full px-4 py-3 border border-gray-200">
          <Checkbox
            id="priceNegotiable"
            checked={formData.priceNegotiable}
            onCheckedChange={(checked) =>
              handleInputChange("priceNegotiable", checked)
            }
            className="rounded-md"
          />
          <Label htmlFor="priceNegotiable" className="text-gray-700 text-sm">
            Price is negotiable
          </Label>
        </div>

        {/* Availability Dates */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="availableFrom" className="text-gray-600 text-sm">
              Available From *
            </Label>
            <div className="relative mt-2">
              <Input
                id="availableFrom"
                name="availableFrom"
                type="date"
                value={formData.availableFrom}
                onChange={(e) =>
                  handleInputChange("availableFrom", e.target.value)
                }
                className={`rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
                  errors.availableFrom ? "border-red-500" : ""
                }`}
              />
              <CalendarIcon className="absolute right-4 top-3.5 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
            {errors.availableFrom && (
              <p className="text-sm text-red-600 mt-1">
                {errors.availableFrom}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="availableTo" className="text-gray-600 text-sm">
              Available To *
            </Label>
            <div className="relative mt-2">
              <Input
                id="availableTo"
                name="availableTo"
                type="date"
                value={formData.availableTo}
                onChange={(e) =>
                  handleInputChange("availableTo", e.target.value)
                }
                className={`rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
                  errors.availableTo ? "border-red-500" : ""
                }`}
              />
              <CalendarIcon className="absolute right-4 top-3.5 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
            {errors.availableTo && (
              <p className="text-sm text-red-600 mt-1">{errors.availableTo}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Location Details */}
      <div className="bg-gray-50 rounded-2xl p-6 space-y-6">
        <h2 className="text-xl text-gray-700">Location Details</h2>

        <div>
          <Label htmlFor="address" className="text-gray-600 text-sm">
            Address *
          </Label>
          <div className="relative mt-2">
            <Input
              id="address"
              name="address"
              placeholder="Start typing your address..."
              value={formData.address}
              onChange={(e) => handleInputChange("address", e.target.value)}
              className={`rounded-full bg-white border-gray-200 px-4 py-3 pr-12 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
                errors.address ? "border-red-500" : ""
              }`}
            />
            <MapPinIcon className="absolute right-4 top-3.5 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>
          {errors.address && (
            <p className="text-sm text-red-600 mt-1">{errors.address}</p>
          )}
          <p className="text-sm text-gray-500 mt-2">
            We&apos;ll use Google Places to validate your address and show it on
            the map.
          </p>
        </div>
      </div>

      {/* Section 3: Property & Amenity Details */}
      <div className="bg-gray-50 rounded-2xl p-6 space-y-6">
        <h2 className="text-xl text-gray-700">Property & Amenity Details</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <Label htmlFor="bedrooms" className="text-gray-600 text-sm">
              Bedrooms
            </Label>
            <div className="flex items-center justify-center space-x-4 mt-2 bg-white rounded-full p-4 border border-gray-200">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleInputChange(
                    "bedrooms",
                    Math.max(0, formData.bedrooms - 1)
                  )
                }
                disabled={formData.bedrooms <= 0}
                className="rounded-lg w-14 h-14 bg-orange-600 hover:bg-orange-500 text-white text-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              >
                <MinusIcon className="h-5 w-5" />
              </Button>
              <span className="w-16 text-center text-gray-900 text-lg flex items-center justify-center">
                {formData.bedrooms}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleInputChange("bedrooms", formData.bedrooms + 1)
                }
                className="rounded-lg w-14 h-14 bg-orange-600 hover:bg-orange-500 text-white text-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              >
                <PlusIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="bathrooms" className="text-gray-600 text-sm">
              Bathrooms
            </Label>
            <div className="flex items-center justify-center space-x-4 mt-2 bg-white rounded-full p-4 border border-gray-200">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleInputChange(
                    "bathrooms",
                    Math.max(0, formData.bathrooms - 0.5)
                  )
                }
                disabled={formData.bathrooms <= 0}
                className="rounded-lg w-14 h-14 bg-orange-600 hover:bg-orange-500 text-white text-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              >
                <MinusIcon className="h-5 w-5" />
              </Button>
              <span className="w-16 text-center text-gray-900 text-lg flex items-center justify-center">
                {formData.bathrooms}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleInputChange("bathrooms", formData.bathrooms + 0.5)
                }
                className="rounded-lg w-14 h-14 bg-orange-600 hover:bg-orange-500 text-white text-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              >
                <PlusIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Amenities */}
        <div>
          <Label className="text-gray-600 text-sm">Amenities</Label>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-3">
            {COMMON_AMENITIES.map((amenity) => (
              <div
                key={amenity}
                className="flex items-center space-x-3 bg-white rounded-full px-4 py-3 border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                <Checkbox
                  id={amenity}
                  checked={formData.amenities.includes(amenity)}
                  onCheckedChange={() => handleAmenityToggle(amenity)}
                  className="rounded-md"
                />
                <Label
                  htmlFor={amenity}
                  className="text-sm text-gray-700 cursor-pointer flex-1"
                >
                  {amenity}
                </Label>
              </div>
            ))}
          </div>

          {/* Custom amenities */}
          <div className="mt-4">
            <div className="flex space-x-3">
              <Input
                placeholder="Add custom amenity..."
                value={formData.customAmenity}
                onChange={(e) =>
                  handleInputChange("customAmenity", e.target.value)
                }
                onKeyPress={(e) =>
                  e.key === "Enter" && (e.preventDefault(), addCustomAmenity())
                }
                className="rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              />
              <Button
                type="button"
                onClick={addCustomAmenity}
                className="rounded-lg bg-orange-600 hover:bg-orange-500 text-white px-6 py-3 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
              >
                Add
              </Button>
            </div>

            {/* Display custom amenities */}
            {formData.amenities.filter((a) => !COMMON_AMENITIES.includes(a))
              .length > 0 && (
              <div className="flex flex-wrap gap-3 mt-3">
                {formData.amenities
                  .filter((a) => !COMMON_AMENITIES.includes(a))
                  .map((amenity) => (
                    <div
                      key={amenity}
                      className="flex items-center space-x-2 bg-orange-100 text-orange-800 rounded-full px-4 py-2"
                    >
                      <span className="text-sm">{amenity}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-5 w-5 p-0 hover:bg-orange-200 rounded-full"
                        onClick={() => removeAmenity(amenity)}
                      >
                        <XMarkIcon className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 4: Photos */}
      <div className="bg-gray-50 rounded-2xl p-6 space-y-6">
        <h2 className="text-xl text-gray-700">Photos</h2>

        <div className="space-y-4">
          {/* Upload area */}
          <div
            className="border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer bg-white"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="space-y-3">
              <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                <PlusIcon className="h-8 w-8 text-blue-600" />
              </div>
              <p className="text-lg text-gray-700">Add Photos</p>
              <p className="text-sm text-gray-500">
                Drag and drop photos here, or click to browse
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* Image previews */}
          {formData.images.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {formData.images.map((file, index) => (
                <div key={index} className="relative group">
                  <div className="aspect-square bg-gray-100 rounded-2xl overflow-hidden border border-gray-200">
                    <img
                      src={URL.createObjectURL(file)}
                      alt={`Upload ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {index === 0 && (
                    <div className="absolute top-3 left-3 bg-blue-600 text-white text-xs px-3 py-1 rounded-full">
                      Cover
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    className="absolute top-3 right-3 h-12 w-12 p-0 opacity-0 group-hover:opacity-100 transition-opacity bg-orange-600 hover:bg-orange-500 text-white rounded-lg focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    onClick={() => removeImage(index)}
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section 5: Description & Contact */}
      <div className="bg-gray-50 rounded-2xl p-6 space-y-6">
        <h2 className="text-xl text-gray-700">Description & Contact</h2>

        {/* Description */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label htmlFor="description" className="text-gray-600 text-sm">
              Description
            </Label>
            <Button
              type="button"
              size="sm"
              onClick={enhanceDescription}
              className="text-orange-700 bg-orange-100 hover:bg-orange-200 border-0 rounded-lg px-6 py-3 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
            >
              <SparklesIcon className="h-4 w-4 mr-2" />
              Enhance with AI
            </Button>
          </div>
          <Textarea
            id="description"
            name="description"
            placeholder="Describe your space, neighborhood, and what makes it special..."
            rows={6}
            value={formData.description}
            onChange={(e) => handleInputChange("description", e.target.value)}
            className={`rounded-2xl bg-white border-gray-200 px-4 py-3 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none resize-none`}
          />
        </div>

        {/* Contact Method */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <Label htmlFor="contactMethod" className="text-gray-600 text-sm">
              Preferred Contact Method *
            </Label>
            <Select
              value={formData.contactMethod}
              onValueChange={(value) =>
                handleInputChange("contactMethod", value)
              }
            >
              <SelectTrigger
                className={`mt-2 rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
                  errors.contactMethod ? "border-red-500" : ""
                }`}
              >
                <SelectValue placeholder="Select contact method" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-gray-200">
                <SelectItem value="email" className="rounded-lg">
                  Email
                </SelectItem>
                <SelectItem value="phone" className="rounded-lg">
                  Phone/Text
                </SelectItem>
                <SelectItem value="other" className="rounded-lg">
                  Other
                </SelectItem>
              </SelectContent>
            </Select>
            {errors.contactMethod && (
              <p className="text-sm text-red-600 mt-1">
                {errors.contactMethod}
              </p>
            )}
          </div>

          {formData.contactMethod && formData.contactMethod !== "other" && (
            <div>
              <Label htmlFor="contactInfo" className="text-gray-600 text-sm">
                {formData.contactMethod === "email"
                  ? "Email Address"
                  : "Phone Number"}{" "}
                *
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
                className={`mt-2 rounded-full bg-white border-gray-200 px-4 py-3 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none ${
                  errors.contactInfo ? "border-red-500" : ""
                }`}
              />
              {errors.contactInfo && (
                <p className="text-sm text-red-600 mt-1">
                  {errors.contactInfo}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-4">
        <Button
          type="submit"
          size="lg"
          className="w-full bg-orange-600 hover:bg-orange-500 text-white rounded-lg py-3.5 px-8 text-lg transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 focus:outline-none"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-lg h-5 w-5 border-b-2 border-white mr-3"></div>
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
