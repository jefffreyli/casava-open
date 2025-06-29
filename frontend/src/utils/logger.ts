// frontend/src/utils/logger.ts

type LoggableValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | object
  | Error;

const getTimestamp = (): string => new Date().toISOString();

const formatArgs = (args: LoggableValue[]): LoggableValue[] => {
  return args.map((arg) =>
    typeof arg === "object" && arg !== null ? JSON.stringify(arg, null, 2) : arg
  );
};

const logger = {
  debug: (...args: LoggableValue[]): void => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[DEBUG][${getTimestamp()}]`, ...formatArgs(args));
    }
  },
  info: (...args: LoggableValue[]): void => {
    console.info(`[INFO][${getTimestamp()}]`, ...formatArgs(args));
  },
  warn: (...args: LoggableValue[]): void => {
    console.warn(`[WARN][${getTimestamp()}]`, ...formatArgs(args));
  },
  error: (...args: LoggableValue[]): void => {
    console.error(`[ERROR][${getTimestamp()}]`, ...formatArgs(args));
  },
};

export default logger;
