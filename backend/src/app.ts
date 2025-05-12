// backend/src/app.ts
import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import mainRouter from "./routes";
import logger from "./utils/logger";
import cookieParser from "cookie-parser";

dotenv.config();

const app: Express = express();
// const port = process.env.PORT || 3001; // PORT is usually handled in server.ts

const corsOptions = {
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use((req: Request, res: Response, next: NextFunction) => {
  logger.info(`Incoming request: ${req.method} ${req.originalUrl}`);
  // logger.debug('Cookies: ', req.cookies); // Uncomment for debugging cookies
  next();
});

app.use("/api", mainRouter);

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  logger.error(`Unhandled error: ${err.message}`, {
    stack: err.stack,
    path: req.path,
  });
  const isDevelopment = process.env.NODE_ENV !== "production";
  res.status(500).json({
    message: "Internal Server Error",
    error: isDevelopment ? err.message : "An unexpected error occurred.",
    ...(isDevelopment && { stack: err.stack }),
  });
});

export default app;
