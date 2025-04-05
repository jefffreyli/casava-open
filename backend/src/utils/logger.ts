/**
 * Logging utility.
 * Configures Winston logger for consistent application logging.
 * Provides different log levels and formats based on environment.
 *
 * Features:
 * - Structured JSON logging for production
 * - Colorized console output for development
 * - Log level configuration via environment
 * - Request context inclusion
 */
import winston from 'winston';

const { createLogger, format, transports } = winston;
const { combine, timestamp, printf, colorize } = format;

// Define log format based on environment
const isDevelopment = process.env.NODE_ENV !== 'production';

// Custom format for development logs
const devLogFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaString = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
  return `${timestamp} ${level}: ${message} ${metaString}`;
});

// Create the logger instance
const logger = createLogger({
  level: isDevelopment ? 'debug' : 'info',
  format: combine(
    timestamp(),
    isDevelopment 
      ? combine(colorize(), devLogFormat)
      : format.json()
  ),
  transports: [
    new transports.Console()
  ],
});

export default logger;
