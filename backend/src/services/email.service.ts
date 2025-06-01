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

  async sendNewListingsNotification(
    userEmail: string,
    feedName: string,
    newListingCount: number,
    feedId: string
  ): Promise<void> {
    if (!userEmail) {
      logger.warn(
        `[EmailService] Cannot send new listings notification for feed "${feedName}": user email is missing.`
      );
      return;
    }

    const subject = `New Listings Found in Your Casava Feed: "${feedName}"`;
    const listingsText =
      newListingCount === 1
        ? "1 new listing"
        : `${newListingCount} new listings`;
    const htmlContent = `
      <p>Hi there,</p>
      <p>We found ${listingsText} in your Casava feed: <strong>${feedName}</strong>.</p>
      <p>View them now:</p>
      <p><a href="${FRONTEND_URL}/explore?feedId=${feedId}">View Listings on Casava</a></p>
      <p>Happy hunting!</p>
      <p>The Casava Team</p>
    `;

    await this.sendEmail({
      to: userEmail,
      subject,
      html: htmlContent,
    });
  },
};
