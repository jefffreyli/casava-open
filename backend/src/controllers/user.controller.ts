// backend/src/controllers/user.controller.ts
import { Request, Response } from "express"; // Ensure these are the correct Express types
import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger.js";

const prisma = new PrismaClient();

// TODO: Notification functionality is incomplete - database fields are missing
// Mapping between frontend values and database enum values
// const FREQUENCY_MAPPING = {
//   "1h": NotificationFrequency.HOURLY,
//   "6h": NotificationFrequency.SIX_HOURLY,
//   "12h": NotificationFrequency.TWELVE_HOURLY,
//   "24h": NotificationFrequency.DAILY,
//   "48h": NotificationFrequency.BI_DAILY,
//   off: NotificationFrequency.OFF,
// } as const;

// const REVERSE_FREQUENCY_MAPPING = {
//   [NotificationFrequency.HOURLY]: "1h",
//   [NotificationFrequency.SIX_HOURLY]: "6h",
//   [NotificationFrequency.TWELVE_HOURLY]: "12h",
//   [NotificationFrequency.DAILY]: "24h",
//   [NotificationFrequency.BI_DAILY]: "48h",
//   [NotificationFrequency.OFF]: "off",
// } as const;

// Explicitly type req and res if not already done by a higher-level type
export const addNewUser: (
  req: Request, // Consider using express.Request if there's ambiguity
  res: Response // Consider using express.Response
) => Promise<void> = async (req, res) => {
  // The return type is Promise<void>
  try {
    const { email, name: requestName } = req.body;

    if (!email) {
      // No explicit return here, but res.status().json() sends response and effectively ends.
      res.status(400).json({ error: "Email is required" });
      return; // Add an explicit return to satisfy Promise<void> more clearly
    }

    let existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(200).json({
        message: "User already exists.",
        user: {
          id: existingUser.id,
          email: existingUser.email,
          name: existingUser.name,
          image: existingUser.image,
          emailVerified: existingUser.emailVerified,
        },
      });
      return; // Add explicit return
    }

    const nameForDb =
      requestName && typeof requestName === "string"
        ? requestName
        : email.split("@")[0];

    const newUser = await prisma.user.create({
      data: {
        email,
        name: nameForDb,
      },
    });

    res.status(201).json({
      message: "User created successfully",
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        image: newUser.image,
        emailVerified: newUser.emailVerified,
      },
    });
    return; // Add explicit return
  } catch (error) {
    logger.error("Signup/User creation error:", error);
    // This path sends a response and then the function ends.
    res
      .status(500)
      .json({ error: "Internal server error during user creation" });
    return; // Add explicit return
  }
  // It's good practice to ensure all paths lead to a response or an explicit throw
  // If there was a path that didn't call res.send/json/etc., and didn't return,
  // that could also lead to issues, but your structure looks like it covers paths.
};

// TODO: Notification functionality is incomplete - commented out until database fields are added
// export const getNotificationPreferences = async (
//   req: Request,
//   res: Response
// ): Promise<void> => {
//   try {
//     const userId = req.user?.id;

//     if (!userId) {
//       res.status(401).json({ error: "Authentication required" });
//       return;
//     }

//     const user = await prisma.user.findUnique({
//       where: { id: userId },
//       select: {
//         emailNotificationFrequency: true,
//         lastEmailSentAt: true,
//       },
//     });

//     if (!user) {
//       res.status(404).json({ error: "User not found" });
//       return;
//     }

//     // Convert database enum to frontend format
//     const frontendFrequency =
//       REVERSE_FREQUENCY_MAPPING[user.emailNotificationFrequency];

//     res.status(200).json({
//       emailNotificationFrequency: frontendFrequency,
//       lastEmailSentAt: user.lastEmailSentAt,
//     });
//   } catch (error) {
//     logger.error("Error fetching notification preferences:", error);
//     res.status(500).json({ error: "Internal server error" });
//   }
// };

// export const updateNotificationPreferences = async (
//   req: Request,
//   res: Response
// ): Promise<void> => {
//   try {
//     const userId = req.user?.id;
//     const { emailNotificationFrequency } = req.body;

//     if (!userId) {
//       res.status(401).json({ error: "Authentication required" });
//       return;
//     }

//     if (!emailNotificationFrequency) {
//       res
//         .status(400)
//         .json({ error: "Email notification frequency is required" });
//       return;
//     }

//     // Validate and convert frontend format to database enum
//     const dbFrequency =
//       FREQUENCY_MAPPING[
//         emailNotificationFrequency as keyof typeof FREQUENCY_MAPPING
//       ];

//     if (!dbFrequency) {
//       res.status(400).json({
//         error: "Invalid frequency. Must be one of: 1h, 6h, 12h, 24h, 48h, off",
//       });
//       return;
//     }

//     const updatedUser = await prisma.user.update({
//       where: { id: userId },
//       data: {
//         emailNotificationFrequency: dbFrequency,
//         updatedAt: new Date(),
//       },
//       select: {
//         emailNotificationFrequency: true,
//         lastEmailSentAt: true,
//       },
//     });

//     // Convert back to frontend format
//     const frontendFrequency =
//       REVERSE_FREQUENCY_MAPPING[updatedUser.emailNotificationFrequency];

//     logger.info(
//       `[UserController] Updated notification preferences for user ${userId}: ${frontendFrequency}`
//     );

//     res.status(200).json({
//       message: "Notification preferences updated successfully",
//       emailNotificationFrequency: frontendFrequency,
//       lastEmailSentAt: updatedUser.lastEmailSentAt,
//     });
//   } catch (error) {
//     logger.error("Error updating notification preferences:", error);
//     res.status(500).json({ error: "Internal server error" });
//   }
// };
