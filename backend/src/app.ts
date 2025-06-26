// backend/src/app.ts
import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import mainRouter from "./routes/index.js";
import logger from "./utils/logger.js";
import cookieParser from "cookie-parser";
import { errorMiddleware } from "./middleware/error.middleware.js";

dotenv.config();

const app: Express = express();

const corsOptions = {
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true, // Important for cookies
};

app.use(cors(corsOptions));
logger.info(`[App] CORS enabled for origin: ${corsOptions.origin}`);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser()); // Use cookie-parser middleware
logger.info("[App] Cookie parser, JSON, and URLencoded middleware configured.");

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  logger.info(
    `[RequestLogger] ${req.method} ${req.originalUrl} - IP: ${req.ip}`
  );
  // logger.debug(`[RequestLogger] Headers: ${JSON.stringify(req.headers)}`);
  // logger.debug(`[RequestLogger] Cookies: ${JSON.stringify(req.cookies)}`);
  if (req.body && Object.keys(req.body).length > 0) {
    // Be careful logging body in production if it contains sensitive data
    logger.debug(`[RequestLogger] Body: ${JSON.stringify(req.body)}`);
  }
  next();
});

app.use("/api", mainRouter);
logger.info("[App] Main API router configured under /api.");

// Use the centralized error handling middleware
app.use(errorMiddleware);

export default app;
