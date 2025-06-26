import { Router } from "express";
import { BadRequestError, NotFoundError } from "../types/error.types.js";
import logger from "../utils/logger.js";

const router = Router();

// Test endpoint to trigger different types of errors
router.get("/error/:type", (req, res, next) => {
  const { type } = req.params;
  
  try {
    switch (type) {
      case "bad-request":
        throw new BadRequestError("This is a test bad request error");
      
      case "not-found":
        throw new NotFoundError("Test resource not found");
      
      case "generic":
        throw new Error("This is a generic test error");
      
      case "async":
        // Simulate async error
        setTimeout(() => {
          throw new Error("This is an async error that should be caught");
        }, 100);
        break;
        
      case "client-error":
        // This simulates client failing to find a resource
        const result = simulateClientError();
        res.json({ result });
        break;
        
      default:
        res.json({ message: "Use /error/bad-request, /error/not-found, /error/generic, or /error/client-error" });
    }
  } catch (error) {
    logger.error("[TestRoute] Error triggered:", error);
    next(error);
  }
});

function simulateClientError() {
  // This function simulates a client error scenario
  const clients: Array<{ id: string; name: string }> = [];
  const failedClient = clients.find(c => c.id === "non-existent");
  if (!failedClient) {
    throw new NotFoundError("Client with id 'non-existent' not found");
  }
  return failedClient;
}

export default router;