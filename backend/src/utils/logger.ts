// backend/src/utils/logger.ts
import winston from "winston";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getFirstAppReference, formatFileLineReference } from "./stackTrace.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { createLogger, format, transports } = winston;
const { combine, timestamp, printf, colorize, errors } = format;

const logFilePath = path.join(__dirname, "../../log.txt");

// Clear the log file on server start
try {
  fs.writeFileSync(logFilePath, "");
} catch (err) {
  // eslint-disable-next-line no-console
  console.error("Failed to clear log.txt on startup:", err);
}

const logFormat = printf(
  ({ level, message, timestamp: ts, stack, ...metadata }) => {
    let msg = `${ts} ${level}: ${message}`;

    // Extract file:line reference from stack if available
    if (stack && typeof stack === "string") {
      const fileLineRef = getFirstAppReference(stack);
      if (fileLineRef) {
        msg += ` at ${formatFileLineReference(fileLineRef)}`;
      }
      // Add full stack trace after the file:line reference
      msg += ` - Stack: ${stack}`;
    }

    // Handle metadata serialization carefully
    const metaParts: string[] = [];
    for (const key in metadata) {
      if (Object.prototype.hasOwnProperty.call(metadata, key)) {
        // Avoid trying to stringify complex objects that Winston might add internally, like symbols
        if (typeof metadata[key] !== "symbol") {
          try {
            metaParts.push(`${key}=${JSON.stringify(metadata[key])}`);
          } catch (e) {
            metaParts.push(`${key}=[Unserializable]`);
          }
        }
      }
    }
    if (metaParts.length > 0) {
      msg += ` { ${metaParts.join(", ")} }`;
    }
    return msg;
  }
);

const logger = createLogger({
  level:
    process.env.LOG_LEVEL ||
    (process.env.NODE_ENV === "production" ? "info" : "debug"),
  format: combine(
    colorize({ all: process.env.NODE_ENV !== "production" }), // Only colorize in non-production
    timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }), // Added milliseconds
    errors({ stack: true }), // This will ensure the stack is included in the 'error' object
    logFormat
  ),
  transports: [
    new transports.Console({
      stderrLevels: ["error"],
      handleExceptions: true, // Winston will handle uncaught exceptions
      handleRejections: true, // Winston will handle unhandled promise rejections
    }),
    new transports.File({
      filename: logFilePath,
      handleExceptions: true,
      handleRejections: true,
      level: "debug", // Log everything to file
    }),
  ],
  exitOnError: false, // Do not exit on handled exceptions by Winston
});

logger.info("[Logger] Winston logger initialized.");
if (process.env.NODE_ENV !== "production") {
  logger.debug("[Logger] Debug logging is enabled.");
}

export default logger;
