import { FeedListingsResult, emailService } from "../services/email.service.js";
import logger from "../utils/logger.js";

/**
 * Send consolidated email notifications to users with new listings
 * Only send if user's preferred time interval has elapsed since last email
 */
export async function sendConsolidatedEmailNotifications(
  feedResults: import("./metricsCollector.js").FeedProcessingResult[]
): Promise<void> {
  // Group results by user email
  const resultsByUser = feedResults.reduce((acc, result) => {
    const userEmail = result.userEmail;

    // Only process results with valid email and new listings
    if (userEmail && result.newListingsCount > 0) {
      if (!acc[userEmail]) {
        acc[userEmail] = [];
      }
      acc[userEmail].push({
        feedId: result.feedId,
        feedName: result.feedName,
        sourceType: result.sourceType,
        newListingsCount: result.newListingsCount,
      });
    }
    return acc;
  }, {} as Record<string, FeedListingsResult[]>);

  const usersWithNewListings = Object.keys(resultsByUser);

  if (usersWithNewListings.length === 0) {
    logger.info("[EmailNotifier] No users have new listings to notify about.");
    return;
  }

  // TODO: Notification functionality temporarily disabled - database fields missing
  // Get user notification preferences and check timing
  const eligibleUsers: string[] = [];
  
  // For now, just add all users with new listings to eligible list
  // TODO: Restore notification timing logic once database fields are added
  eligibleUsers.push(...usersWithNewListings);

  // for (const userEmail of usersWithNewListings) {
  //   try {
  //     const user = await import("../lib/prisma.js").then(({ prisma }) =>
  //       prisma.user.findUnique({
  //         where: { email: userEmail },
  //         select: {
  //           id: true,
  //           emailNotificationFrequency: true,
  //           lastEmailSentAt: true,
  //         },
  //       })
  //     );

  //     if (!user) {
  //       logger.warn(`[EmailNotifier] User not found for email: ${userEmail}`);
  //       continue;
  //     }

  //     // Check if notifications are disabled
  //     if (user.emailNotificationFrequency === "OFF") {
  //       logger.debug(
  //         `[EmailNotifier] Notifications disabled for user: ${userEmail}`
  //       );
  //       continue;
  //     }

  //     // Check if enough time has passed since last email
  //     const shouldSendEmail = shouldSendEmailToUser(
  //       user.emailNotificationFrequency,
  //       user.lastEmailSentAt
  //     );

  //     if (shouldSendEmail) {
  //       eligibleUsers.push(userEmail);
  //     } else {
  //       logger.debug(
  //         `[EmailNotifier] Not enough time elapsed since last email for user: ${userEmail}`
  //       );
  //     }
  //   } catch (error) {
  //     logger.error(
  //       `[EmailNotifier] Error checking notification preferences for ${userEmail}:`,
  //       error
  //     );
  //   }
  // }

  if (eligibleUsers.length === 0) {
    logger.info(
      "[EmailNotifier] No users eligible for email notifications based on their timing preferences."
    );
    return;
  }

  logger.info(
    `[EmailNotifier] Sending consolidated email notifications to ${
      eligibleUsers.length
    } eligible users: ${eligibleUsers.join(", ")}`
  );

  // Send emails to eligible users and update their lastEmailSentAt
  for (const userEmail of eligibleUsers) {
    const userFeedResults = resultsByUser[userEmail];
    const totalNewListings = userFeedResults.reduce(
      (sum, result) => sum + result.newListingsCount,
      0
    );

    try {
      await emailService.sendConsolidatedListingsNotification(
        userEmail,
        userFeedResults
      );

      // TODO: Update lastEmailSentAt when database field is added
      // await import("../lib/prisma.js").then(({ prisma }) =>
      //   prisma.user.update({
      //     where: { email: userEmail },
      //     data: { lastEmailSentAt: new Date() },
      //   })
      // );

      logger.info(
        `[EmailNotifier] Consolidated email sent to ${userEmail}: ${totalNewListings} listings across ${userFeedResults.length} feeds`
      );
    } catch (error) {
      logger.error(
        `[EmailNotifier] Failed to send consolidated email to ${userEmail}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  logger.info(
    `[EmailNotifier] Completed sending consolidated email notifications to ${eligibleUsers.length} users.`
  );
}

/**
 * Check if enough time has passed since last email based on user's frequency preference
 */
export function shouldSendEmailToUser(
  frequency: string,
  lastEmailSentAt: Date | null
): boolean {
  if (!lastEmailSentAt) {
    // No previous email sent, always send
    return true;
  }

  const now = new Date();
  const timeSinceLastEmail = now.getTime() - lastEmailSentAt.getTime();

  // Convert frequency to milliseconds
  const frequencyMs = getFrequencyInMilliseconds(frequency);

  return timeSinceLastEmail >= frequencyMs;
}

/**
 * Convert notification frequency enum to milliseconds
 */
export function getFrequencyInMilliseconds(frequency: string): number {
  const HOUR = 60 * 60 * 1000;

  switch (frequency) {
    case "HOURLY":
      return 1 * HOUR;
    case "SIX_HOURLY":
      return 6 * HOUR;
    case "TWELVE_HOURLY":
      return 12 * HOUR;
    case "DAILY":
      return 24 * HOUR;
    case "BI_DAILY":
      return 48 * HOUR;
    case "OFF":
      return Infinity; // Never send
    default:
      logger.warn(
        `[EmailNotifier] Unknown frequency: ${frequency}, defaulting to daily`
      );
      return 24 * HOUR;
  }
}
