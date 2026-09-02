import { createHash, createHmac } from "node:crypto";
import {
  TRUST_EVALUATION_VERSION,
  TRUST_MIN_FINGERPRINT_SECRET_BYTES,
  TrustListingInput,
} from "../types/trust-assessment.types.js";

const PLACEHOLDER_ADDRESSES = new Set([
  "",
  "n/a",
  "na",
  "not specified",
  "unknown",
  "unknown address",
]);
const COMMON_TITLE_WORDS = new Set([
  "and",
  "apartment",
  "available",
  "bedroom",
  "for",
  "from",
  "home",
  "lease",
  "rent",
  "room",
  "sublet",
  "the",
  "with",
]);

export function normalizeTrustText(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

export function validFingerprintSecret(secret?: string): string | undefined {
  if (!secret) return undefined;
  return Buffer.byteLength(secret, "utf8") >= TRUST_MIN_FINGERPRINT_SECRET_BYTES
    ? secret
    : undefined;
}

function redactContacts(value: string): string {
  const withoutEmails = value.replace(
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    "[email]"
  );
  return normalizeTrustText(
    withoutEmails.replace(/(?:\+?\d[\d(). -]{8,}\d)/g, (match) => {
      const length = match.replace(/\D/g, "").length;
      return length >= 10 && length <= 15 ? "[phone]" : match;
    })
  );
}

function extractNormalizedContacts(listing: TrustListingInput): string[] {
  const text = `${listing.title.slice(0, 512)} ${listing.description.slice(0, 50_000)}`;
  const contacts = new Set<string>();
  for (const match of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
    contacts.add(`email:${match[0].toLowerCase()}`);
  }
  for (const match of text.matchAll(/(?:\+?\d[\d(). -]{8,}\d)/g)) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15) contacts.add(`phone:${digits}`);
  }
  return [...contacts].slice(0, 12);
}

export function contactFingerprints(
  listing: TrustListingInput,
  secret: string
): Set<string> {
  return new Set(
    extractNormalizedContacts(listing).map((contact) =>
      createHmac("sha256", secret).update(contact).digest("base64url")
    )
  );
}

export function canonicalImageReferences(listing: TrustListingInput): Set<string> {
  const references = new Set<string>();
  for (const reference of listing.images.slice(0, 20)) {
    try {
      const url = new URL(reference);
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      if (
        /(?:placeholder|placehold\.co|no[-_]?image|default|missing|avatar|logo)/i.test(
          `${url.hostname}${url.pathname}`
        )
      ) {
        continue;
      }
      url.hash = "";
      references.add(url.toString());
    } catch {
      continue;
    }
  }
  return references;
}

export function intersects(left: Set<string>, right: Set<string>): boolean {
  for (const value of left) if (right.has(value)) return true;
  return false;
}

export function normalizedAddress(listing: TrustListingInput): string | null {
  const rawStreet = normalizeTrustText(listing.addressStreet);
  const street = rawStreet.replace(/[^a-z0-9]/g, "");
  if (PLACEHOLDER_ADDRESSES.has(rawStreet) || street.length < 5) return null;
  return `${street}:${listing.addressPostalCode || "unknown"}`;
}

function normalizedPrice(value: string): string | null {
  const numeric = value.replace(/[^0-9.]/g, "");
  return numeric && Number(numeric) > 0 ? String(Number(numeric)) : null;
}

function titleTokens(value: string): Set<string> {
  return new Set(
    normalizeTrustText(value)
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2 && !COMMON_TITLE_WORDS.has(word))
      .slice(0, 40)
  );
}

function titleSimilarity(left: string, right: string): number {
  const leftTokens = titleTokens(left);
  const rightTokens = titleTokens(right);
  if (leftTokens.size < 3 || rightTokens.size < 3) return 0;
  const intersection = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  return union === 0 ? 0 : intersection / union;
}

function hasMatchingPriceAndRooms(
  left: TrustListingInput,
  right: TrustListingInput
): boolean {
  const leftPrice = normalizedPrice(left.price);
  return leftPrice !== null && leftPrice === normalizedPrice(right.price) && left.rooms === right.rooms;
}

export function hasAddressSupport(
  left: TrustListingInput,
  right: TrustListingInput
): boolean {
  return hasMatchingPriceAndRooms(left, right) || titleSimilarity(left.title, right.title) >= 0.65;
}

export function hasContactCorroboration(
  left: TrustListingInput,
  right: TrustListingInput
): boolean {
  const leftAddress = normalizedAddress(left);
  return (
    (leftAddress !== null && leftAddress === normalizedAddress(right)) ||
    (hasMatchingPriceAndRooms(left, right) &&
      titleSimilarity(left.title, right.title) >= 0.45)
  );
}

export function hasImageCorroboration(
  left: TrustListingInput,
  right: TrustListingInput
): boolean {
  const leftAddress = normalizedAddress(left);
  return (
    hasMatchingPriceAndRooms(left, right) ||
    titleSimilarity(left.title, right.title) >= 0.65 ||
    (leftAddress !== null && leftAddress === normalizedAddress(right))
  );
}

export function assessmentInputDigest(
  listing: TrustListingInput,
  fingerprintSecret?: string
): string {
  const secret = validFingerprintSecret(fingerprintSecret);
  const contactSetFingerprint = secret
    ? createHmac("sha256", secret)
        .update([...contactFingerprints(listing, secret)].sort().join("\0"))
        .digest("base64url")
    : null;
  return createHash("sha256")
    .update(
      JSON.stringify({
        evaluationVersion: TRUST_EVALUATION_VERSION,
        title: redactContacts(listing.title),
        description: redactContacts(listing.description),
        contactSetFingerprint,
        addressStreet: listing.addressStreet,
        addressCity: listing.addressCity,
        addressPostalCode: listing.addressPostalCode,
        price: listing.price,
        rooms: listing.rooms,
        images: listing.images,
      })
    )
    .digest("hex");
}
