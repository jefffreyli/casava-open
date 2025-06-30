import logger from "../utils/logger.js";

const DEFAULT_LOCK_KEY = "hourly_feed_check_cron";

/**
 * Simple in-memory lock manager for preventing overlapping cron job executions
 * In a distributed system, this should be replaced with Redis or database-based locking
 * 
 * For example, if scraping takes 12 minutes but cron runs every 10 minutes, 
 * the lock prevents starting a second job while the first is still processing.
 */
class CronLockManager {
  private locks: Map<string, boolean> = new Map();

  /**
   * Attempt to acquire a lock for the given key
   */
  async acquireLock(lockKey: string = DEFAULT_LOCK_KEY): Promise<boolean> {
    if (this.locks.get(lockKey)) {
      logger.info(
        `[LockManager] Previous job for ${lockKey} is still running. Skipping new run.`
      );
      return false;
    }

    this.locks.set(lockKey, true);
    logger.info(`[LockManager] Acquired lock for ${lockKey}.`);
    return true;
  }

  /**
   * Release the lock for the given key
   */
  releaseLock(lockKey: string = DEFAULT_LOCK_KEY): void {
    this.locks.set(lockKey, false);
    logger.info(`[LockManager] Released lock for ${lockKey}.`);
  }

  /**
   * Check if a lock is currently held
   */
  isLocked(lockKey: string = DEFAULT_LOCK_KEY): boolean {
    return this.locks.get(lockKey) || false;
  }

  /**
   * Force release all locks (use with caution)
   */
  releaseAllLocks(): void {
    this.locks.clear();
    logger.warn("[LockManager] All locks forcefully released.");
  }
}

// Export singleton instance
export const lockManager = new CronLockManager();
