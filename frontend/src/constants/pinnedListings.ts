/**
 * Constants for frontend pinned listings functionality
 */
export const PINNED_LISTINGS_CONFIG = {
  DEBOUNCE_DELAY_MS: 300,
  MAX_PINNED_LISTINGS: 3,
  MIN_RANK: 1,
  MAX_RANK: 3,
} as const;

export type PinnedListingsConfig = typeof PINNED_LISTINGS_CONFIG;
