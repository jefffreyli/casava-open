/**
 * Prisma client singleton.
 * Ensures a single Prisma client instance is used application-wide.
 * Manages connection lifecycle and provides query logging in development.
 *
 * Exports:
 * - prisma: The singleton PrismaClient instance
 * - disconnectPrisma: Function to close the connection
 */
