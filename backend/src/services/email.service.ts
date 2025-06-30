import nodemailer from "nodemailer";
import logger from "../utils/logger.js";

const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587", 10);
const SMTP_SECURE = process.env.SMTP_SECURE === "true"; // false for 587 with STARTTLS, true for 465
const SMTP_USER = process.env.SMTP_USER || "casavaapp@gmail.com";
const SMTP_PASSWORD = process.env.PASSWORD;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

if (!SMTP_PASSWORD) {
  logger.warn(
    "[EmailService] SMTP_PASSWORD (or PASSWORD env var) is not set. Email notifications will be disabled."
  );
}

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_SECURE, // true for 465, false for other ports like 587 (STARTTLS)
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASSWORD,
  },
  tls: {
    // do not fail on invalid certs (if using self-signed in dev, though Gmail won't be self-signed)
    rejectUnauthorized: process.env.NODE_ENV === "production",
  },
});

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface FeedListingsResult {
  feedId: string;
  feedName: string;
  sourceType: string;
  newListingsCount: number;
}

export const emailService = {
  async sendEmail(options: EmailOptions): Promise<boolean> {
    if (!SMTP_PASSWORD) {
      logger.warn(
        `[EmailService] Attempted to send email to ${options.to} but SMTP is not configured (missing password).`
      );
      return false;
    }

    const mailOptions = {
      from: `"Casava App" <${SMTP_USER}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text || options.html.replace(/<[^>]*>?/gm, ""),
    };

    try {
      await transporter.verify();
      const info = await transporter.sendMail(mailOptions);
      logger.info(
        `[EmailService] Email sent to ${options.to}: ${info.messageId}`
      );
      return true;
    } catch (error) {
      logger.error(`[EmailService] Error sending email to ${options.to}:`, {
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
      return false;
    }
  },

  /**
   * Send consolidated email notification with all new listings across multiple feeds
   */
  async sendConsolidatedListingsNotification(
    userEmail: string,
    feedResults: FeedListingsResult[]
  ): Promise<void> {
    if (!userEmail) {
      logger.warn(
        "[EmailService] Cannot send consolidated listings notification: user email is missing."
      );
      return;
    }

    if (feedResults.length === 0) {
      logger.info(
        `[EmailService] No new listings to notify for user ${userEmail}`
      );
      return;
    }

    const totalNewListings = feedResults.reduce(
      (sum, result) => sum + result.newListingsCount,
      0
    );

    if (totalNewListings === 0) {
      logger.info(
        `[EmailService] No new listings found across any feeds for user ${userEmail}`
      );
      return;
    }

    logger.info(
      `[EmailService] Preparing consolidated email for ${userEmail}: ${totalNewListings} listings across ${feedResults.length} feeds`
    );

    const subject = `New Listings Found in Your Casava Feeds - ${totalNewListings} Total`;

    // Group feeds by source type for better organization
    const feedsBySource = feedResults.reduce((acc, result) => {
      if (!acc[result.sourceType]) {
        acc[result.sourceType] = [];
      }
      acc[result.sourceType].push(result);
      return acc;
    }, {} as Record<string, FeedListingsResult[]>);

    // Build text content for plain email
    let feedSummaryText = "";
    for (const [sourceType, feeds] of Object.entries(feedsBySource)) {
      const sourceTotal = feeds.reduce(
        (sum, feed) => sum + feed.newListingsCount,
        0
      );

      feedSummaryText += `\n${sourceType.toUpperCase()} - ${sourceTotal} new listing${
        sourceTotal === 1 ? "" : "s"
      }:\n`;

      for (const feed of feeds) {
        if (feed.newListingsCount > 0) {
          feedSummaryText += `  • ${feed.feedName}: ${
            feed.newListingsCount
          } new listing${feed.newListingsCount === 1 ? "" : "s"}\n`;
        }
      }
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>New Listings Found - Casava</title>
      </head>
      <body>
        <h1>🏠 New Listings Found!</h1>
        <p>We discovered ${totalNewListings} new listing${
      totalNewListings === 1 ? "" : "s"
    } for you across ${feedResults.length} feed${
      feedResults.length === 1 ? "" : "s"
    }.</p>

        <h2>Summary</h2>
        <p><strong>${totalNewListings}</strong> Total New Listing${
      totalNewListings === 1 ? "" : "s"
    }</p>
        
        <h2>Feeds by Source</h2>
        ${Object.entries(feedsBySource)
          .map(([sourceType, feeds]) => {
            const sourceTotal = feeds.reduce(
              (sum, feed) => sum + feed.newListingsCount,
              0
            );

            return `
            <h3>${sourceType.toUpperCase()} - ${sourceTotal} new listing${
              sourceTotal === 1 ? "" : "s"
            }</h3>
            <ul>
              ${feeds
                .filter((feed) => feed.newListingsCount > 0)
                .map(
                  (feed) => `
                <li>
                  <strong>${feed.feedName}</strong> - ${
                    feed.newListingsCount
                  } new listing${feed.newListingsCount === 1 ? "" : "s"}
                  <br>
                  <a href="${FRONTEND_URL}/explore?feedId=${
                    feed.feedId
                  }">View Listings</a>
                </li>
              `
                )
                .join("")}
            </ul>
            `;
          })
          .join("")}

        <h2>Quick Actions</h2>
        <p>
          <a href="${FRONTEND_URL}/explore">View All Listings</a> | 
          <a href="${FRONTEND_URL}/feeds">Manage Feeds</a>
        </p>

        <hr>
        <p>
          Happy hunting! 🎯<br>
          <strong>The Casava Team</strong>
        </p>
        <p>
          <small>
            You're receiving this because you have active feeds on Casava.<br>
            Need help? Contact us at support@casava.app
          </small>
        </p>
      </body>
      </html>
    `;

    const textContent = `
New Listings Found - ${totalNewListings} Total

Hi there! We found ${totalNewListings} new listing${
      totalNewListings === 1 ? "" : "s"
    } across your Casava feeds.

${feedSummaryText}

Quick Access:
- View All Listings: ${FRONTEND_URL}/explore
- Manage Your Feeds: ${FRONTEND_URL}/feeds

Happy hunting!
The Casava Team
    `;

    const emailSent = await this.sendEmail({
      to: userEmail,
      subject,
      html: htmlContent,
      text: textContent,
    });

    if (emailSent) {
      logger.info(
        `[EmailService] Consolidated listings notification sent successfully to ${userEmail}: ${totalNewListings} listings across ${feedResults.length} feeds`
      );
    } else {
      logger.error(
        `[EmailService] Failed to send consolidated listings notification to ${userEmail}`
      );
    }
  },
};
