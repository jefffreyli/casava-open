/**
 * Constants for pinned listings functionality
 */
export const PINNED_LISTINGS_CONSTANTS = {
  MAX_PINNED_LISTINGS: 3,
  MAX_BATCH_SIZE: 100,
  MIN_RANK: 1,
  MAX_RANK: 3,
} as const;

export type PinnedListingsConstants = typeof PINNED_LISTINGS_CONSTANTS;