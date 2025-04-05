/**
 * Listing endpoints.
 * Defines routes for listing-related operations.
 * Maps HTTP methods and paths to controller functions.
 *
 * Endpoints:
 * - GET /listings: List all listings with filtering
 * - GET /listings/:id: Get listing by ID
 * - POST /listings: Create new listing
 * - PUT /listings/:id: Update existing listing
 * - DELETE /listings/:id: Delete listing
 */
import { Router } from 'express';
import { listingController } from '../controllers/listing.controller';

const router = Router();

// Get all listings (with optional filtering)
router.get('/', listingController.getAllListings);

// Get listing by ID
router.get('/:id', listingController.getListingById);

// Create new listing
router.post('/', listingController.createListing);

// Update existing listing
router.put('/:id', listingController.updateListing);

// Delete listing
router.delete('/:id', listingController.deleteListing);

export default router;
