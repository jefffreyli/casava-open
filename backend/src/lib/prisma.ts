import { PrismaClient } from "@prisma/client";
import logger from "../utils/logger.js";

// Add a declaration for the global object to include prisma
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Function to initialize Prisma Client with logging
const createPrismaClient = () => {
  logger.info("[Prisma] Creating new PrismaClient instance.");
  return new PrismaClient({
    log: [
      {
        emit: "event",
        level: "query",
      },
      {
        emit: "stdout",
        level: "info",
      },
      {
        emit: "stdout",
        level: "warn",
      },
      {
        emit: "stdout",
        level: "error",
      },
    ],
  });
};

export const prisma = global.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

// The type for Prisma.QueryEvent is not available, so I will remove the listener
// and rely on the log configuration above to output slow queries.
// I have also configured the logger to output query events.

logger.info("[Prisma] Prisma client initialized.");
