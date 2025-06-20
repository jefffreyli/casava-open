// backend/src/utils/browser-pool.ts
import puppeteer, { Browser, Page } from "puppeteer";
import logger from "./logger.js";

/**
 * Bright Data Browser Session Manager
 * 
 * Bright Data only allows ONE navigation per browser session.
 * This means we cannot reuse browser instances for multiple navigations.
 * Instead, we create a fresh browser session for each page.goto() call.
 */
export class BrowserPool {
  private browserWSEndpoint: string;
  private activeSessions: Set<Browser> = new Set();
  private maxConcurrentSessions: number;

  constructor(browserWSEndpoint: string, maxConcurrentSessions: number = 10) {
    this.browserWSEndpoint = browserWSEndpoint;
    this.maxConcurrentSessions = maxConcurrentSessions;
    
    logger.info(`[BrowserPool] Initialized for one-navigation-per-session with max ${maxConcurrentSessions} concurrent sessions`);
  }

  /**
   * Create a new browser session for a single navigation
   * Each call creates a fresh browser that can navigate to ONE URL
   */
  async acquire(): Promise<Browser> {
    // Wait if we're at max concurrent sessions
    while (this.activeSessions.size >= this.maxConcurrentSessions) {
      logger.info(`[BrowserPool] At max concurrent sessions (${this.maxConcurrentSessions}). Waiting...`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const browser = await this.createBrowser();
    this.activeSessions.add(browser);
    
    logger.debug(`[BrowserPool] Created new browser session. Active sessions: ${this.activeSessions.size}`);
    return browser;
  }

  /**
   * Release and disconnect a browser session after use
   * Since Bright Data limits us to one navigation, we always disconnect after use
   */
  async release(browser: Browser): Promise<void> {
    this.activeSessions.delete(browser);
    
    try {
      if (browser.isConnected()) {
        // Close all pages first
        const pages = await browser.pages();
        await Promise.all(pages.map(page => page.close().catch(() => {})));
        
        // Disconnect the browser session
        await browser.disconnect();
      }
    } catch (error) {
      logger.warn(`[BrowserPool] Error releasing browser session: ${(error as Error).message}`);
    }
    
    logger.debug(`[BrowserPool] Released browser session. Active sessions: ${this.activeSessions.size}`);
  }

  /**
   * Create a new browser instance
   */
  private async createBrowser(): Promise<Browser> {
    return await puppeteer.connect({
      browserWSEndpoint: this.browserWSEndpoint,
      defaultViewport: null,
    });
  }

  /**
   * Close all active browser sessions
   */
  async destroy(): Promise<void> {
    logger.info(`[BrowserPool] Destroying ${this.activeSessions.size} active browser sessions`);
    
    const disconnectPromises = Array.from(this.activeSessions).map(async (browser) => {
      try {
        if (browser.isConnected()) {
          const pages = await browser.pages();
          await Promise.all(pages.map(page => page.close().catch(() => {})));
          await browser.disconnect();
        }
      } catch (error) {
        logger.error(`[BrowserPool] Error disconnecting browser during destroy: ${(error as Error).message}`);
      }
    });
    
    await Promise.all(disconnectPromises);
    this.activeSessions.clear();
  }

  /**
   * Get session statistics
   */
  getStats(): { activeSessions: number; maxConcurrentSessions: number } {
    return {
      activeSessions: this.activeSessions.size,
      maxConcurrentSessions: this.maxConcurrentSessions
    };
  }
}