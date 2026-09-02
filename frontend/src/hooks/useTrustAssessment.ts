import { useEffect, useState } from "react";
import { backendFetch } from "@/lib/backend-fetch";
import {
  TrustAssessment,
  trustAssessmentSchema,
} from "@/types/trust-assessment";

const REQUEST_TIMEOUT_MS = 8_000;

export function useTrustAssessment(listingId: string, enabled: boolean) {
  const [assessment, setAssessment] = useState<TrustAssessment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [requestedListingId, setRequestedListingId] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !listingId) {
      setAssessment(null);
      setIsLoading(false);
      setIsUnavailable(false);
      setRequestedListingId(null);
      return;
    }

    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    setAssessment(null);
    setIsUnavailable(false);
    setIsLoading(true);
    setRequestedListingId(listingId);

    void backendFetch(
      `/listings/${encodeURIComponent(listingId)}/trust-assessment`,
      { signal: controller.signal }
    )
      .then((response) => response.json())
      .then((payload: unknown) => {
        if (!controller.signal.aborted) {
          setAssessment(trustAssessmentSchema.parse(payload));
        }
      })
      .catch(() => {
        if (active) setIsUnavailable(true);
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [enabled, listingId]);

  const isAwaitingCurrentListing = enabled && requestedListingId !== listingId;
  return {
    assessment: isAwaitingCurrentListing ? null : assessment,
    isLoading: isAwaitingCurrentListing || isLoading,
    isUnavailable: isAwaitingCurrentListing ? false : isUnavailable,
  };
}
