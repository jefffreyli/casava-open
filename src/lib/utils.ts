import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Listing } from "@/types";

/**
 * Combines class names using clsx and tailwind-merge
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats a date string to a readable format
 */
export function formatDate(dateString: string): string {
  if (!dateString) return "Not specified";

  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

/**
 * Calculates the relative time from a post date
 */
export function calculateRelativeTime(postTimeString: string): string {
  if (!postTimeString) return "Date unknown";

  const postTime = new Date(postTimeString);
  const now = new Date();

  const diffTime = Math.abs(now.getTime() - postTime.getTime());
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffTime / (1000 * 60 * 60));

  if (diffHours < 24) {
    return diffHours <= 1 ? "Just now" : `${diffHours}h ago`;
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks}w ago`;
  } else {
    return `${formatDate(postTimeString)}`;
  }
}

/**
 * Gets a description of the property type
 */
export function getPropertyDescription(listing: Listing): string {
  if (!listing) return "Unknown property";

  if (listing.property_type.toLowerCase().includes("room")) {
    const bedroomText = listing.bedrooms ? `${listing.bedrooms} Bed` : "";
    const bathroomText = listing.bathrooms ? `${listing.bathrooms} Bath` : "";
    const separator = bedroomText && bathroomText ? "/" : "";

    return `Private Room in ${bedroomText}${separator}${bathroomText} Apt`;
  } else if (listing.property_type.toLowerCase().includes("studio")) {
    return "Studio Apartment";
  } else {
    const bedroomText = listing.bedrooms
      ? `${listing.bedrooms} Bedroom`
      : "Apartment";
    const bathroomText = listing.bathrooms ? `${listing.bathrooms} Bath` : "";
    const separator = bedroomText && bathroomText ? " / " : "";

    return `${bedroomText}${separator}${bathroomText}`;
  }
}

/**
 * Formats currency to USD
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Truncates text with ellipsis
 */
export function truncateText(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}
