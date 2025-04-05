/**
 * Central router registry.
 * Consolidates all route modules and attaches them to the main router.
 * Provides a single point for API route registration.
 *
 * Includes:
 * - References to individual route modules
 * - Base path configuration for API versioning
 * - Health check and basic info endpoints
 */
import { Router } from 'express';
import listingRoutes from './listing.routes';

const router = Router();

// API version prefix
const API_VERSION = 'v1';

// Register all route modules
router.use(`/${API_VERSION}/listings`, listingRoutes);

// Default route for API information
router.get('/', (req, res) => {
  res.json({
    name: 'Casava API',
    version: API_VERSION,
    documentation: '/api/docs',
    status: 'available'
  });
});

export default router;
