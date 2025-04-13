/**
 * Database connection management.
 * Initializes and manages Prisma client instance.
 * Handles connection pooling and reconnection.
 *
 * Exports:
 * - prisma: PrismaClient instance
 * - connectDatabase: Function to initialize database connection
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const connectDatabase = async () => {
  try {
    await prisma.$connect();
    console.log("Database connected successfully");
  } catch (error) {
    console.error("Error connecting to database:", error);
    process.exit(1);
  }
};

export default prisma;
