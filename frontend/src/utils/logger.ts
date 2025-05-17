// frontend/src/utils/logger.ts

const getTimestamp = (): string => new Date().toISOString();

const formatArgs = (args: any[]): any[] => {
  return args.map((arg) =>
    typeof arg === "object" ? JSON.stringify(arg, null, 2) : arg
  );
};

const logger = {
  debug: (...args: any[]): void => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[DEBUG][${getTimestamp()}]`, ...formatArgs(args));
    }
  },
  info: (...args: any[]): void => {
    console.info(`[INFO][${getTimestamp()}]`, ...formatArgs(args));
  },
  warn: (...args: any[]): void => {
    console.warn(`[WARN][${getTimestamp()}]`, ...formatArgs(args));
  },
  error: (...args: any[]): void => {
    console.error(`[ERROR][${getTimestamp()}]`, ...formatArgs(args));
  },
};

export default logger;
