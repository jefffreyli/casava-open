// backend/src/utils/token-limiter.ts
import logger from "./logger.js";

// Rough approximation: 1 token ≈ 4 characters for English text
const CHARS_PER_TOKEN = 4;

// Gemini 1.5 Flash has a context window of 1M tokens, but we'll be conservative
// Leave room for system prompts and response
const MAX_TOKENS_PER_REQUEST = 30000; // Conservative limit for single request
const MAX_CHARS_PER_REQUEST = MAX_TOKENS_PER_REQUEST * CHARS_PER_TOKEN;

// For batch processing, we need to ensure the total doesn't exceed limits
const MAX_TOKENS_PER_BATCH = 100000; // Total for all items in a batch
const MAX_CHARS_PER_BATCH = MAX_TOKENS_PER_BATCH * CHARS_PER_TOKEN;

export interface TokenLimitedItem {
  content: string;
  truncated: boolean;
  originalLength: number;
  estimatedTokens: number;
}

/**
 * Estimates token count for a given text
 * @param text The text to estimate tokens for
 * @returns Estimated token count
 */
export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  // More accurate estimation considering whitespace and punctuation
  const words = text.split(/\s+/).length;
  const chars = text.length;
  // Average between character-based and word-based estimation
  return Math.ceil((chars / CHARS_PER_TOKEN + words * 1.3) / 2);
}

/**
 * Truncates text to fit within token limit
 * @param text The text to truncate
 * @param maxTokens Maximum allowed tokens
 * @returns Truncated text
 */
export function truncateToTokenLimit(text: string, maxTokens: number): string {
  const estimatedTokens = estimateTokenCount(text);
  if (estimatedTokens <= maxTokens) {
    return text;
  }

  // Calculate approximate character limit
  const ratio = maxTokens / estimatedTokens;
  const targetLength = Math.floor(text.length * ratio * 0.95); // 95% to be safe
  
  // Try to truncate at a sentence boundary
  const truncated = text.substring(0, targetLength);
  const lastPeriod = truncated.lastIndexOf('.');
  const lastNewline = truncated.lastIndexOf('\n');
  
  const cutPoint = Math.max(lastPeriod, lastNewline);
  if (cutPoint > targetLength * 0.8) {
    return truncated.substring(0, cutPoint + 1) + "\n\n[Content truncated for processing]";
  }
  
  return truncated + "... [Content truncated for processing]";
}

/**
 * Validates and potentially truncates content for LLM processing
 * @param content The content to validate
 * @param itemId Identifier for logging
 * @returns Token-limited item with metadata
 */
export function validateAndLimitTokens(content: string, itemId: string): TokenLimitedItem {
  const originalLength = content.length;
  const estimatedTokens = estimateTokenCount(content);
  
  if (estimatedTokens > MAX_TOKENS_PER_REQUEST) {
    logger.warn(
      `[TokenLimiter] Content for ${itemId} exceeds token limit. Estimated: ${estimatedTokens}, Max: ${MAX_TOKENS_PER_REQUEST}. Truncating.`
    );
    
    const truncatedContent = truncateToTokenLimit(content, MAX_TOKENS_PER_REQUEST);
    const newTokens = estimateTokenCount(truncatedContent);
    
    return {
      content: truncatedContent,
      truncated: true,
      originalLength,
      estimatedTokens: newTokens
    };
  }
  
  return {
    content,
    truncated: false,
    originalLength,
    estimatedTokens
  };
}

/**
 * Validates batch size for LLM processing
 * @param items Array of items to process
 * @param getContent Function to extract content from each item
 * @returns Recommended batch size
 */
export function calculateOptimalBatchSize<T>(
  items: T[], 
  getContent: (item: T) => string
): number {
  let totalTokens = 0;
  let optimalBatchSize = 0;
  
  for (const item of items) {
    const content = getContent(item);
    const tokens = estimateTokenCount(content);
    
    if (totalTokens + tokens > MAX_TOKENS_PER_BATCH) {
      break;
    }
    
    totalTokens += tokens;
    optimalBatchSize++;
  }
  
  // Ensure at least 1 item per batch
  return Math.max(1, optimalBatchSize);
}

/**
 * Splits items into token-aware batches
 * @param items Items to batch
 * @param getContent Function to extract content from each item
 * @param maxBatchSize Maximum items per batch (optional)
 * @returns Array of batches
 */
export function createTokenAwareBatches<T>(
  items: T[],
  getContent: (item: T) => string,
  maxBatchSize?: number
): T[][] {
  const batches: T[][] = [];
  let currentBatch: T[] = [];
  let currentBatchTokens = 0;
  
  for (const item of items) {
    const content = getContent(item);
    const tokens = estimateTokenCount(content);
    
    // Check if adding this item would exceed limits
    const wouldExceedTokens = currentBatchTokens + tokens > MAX_TOKENS_PER_BATCH;
    const wouldExceedSize = maxBatchSize && currentBatch.length >= maxBatchSize;
    
    if (currentBatch.length > 0 && (wouldExceedTokens || wouldExceedSize)) {
      // Start a new batch
      batches.push(currentBatch);
      currentBatch = [];
      currentBatchTokens = 0;
    }
    
    currentBatch.push(item);
    currentBatchTokens += tokens;
  }
  
  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }
  
  logger.info(
    `[TokenLimiter] Split ${items.length} items into ${batches.length} token-aware batches`
  );
  
  return batches;
}