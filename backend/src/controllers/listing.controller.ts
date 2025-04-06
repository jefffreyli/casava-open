/**
 * Listing controller.
 * Handles HTTP requests for listing resources.
 * Converts between HTTP and service layer.
 *
 * Responsibilities:
 * - Request validation
 * - Parameter extraction
 * - Response formatting
 * - Error handling
 * - Service layer delegation
 */
import { Request, Response, NextFunction } from 'express';
import { listingService } from '../services/listing.service';
import { NotFoundError, BadRequestError, ListingCreateDTO, ListingUpdateDTO } from '../types';

export const listingController = {
  // Get all listings with optional filtering
  async getAllListings(req: Request, res: Response, next: NextFunction) {
    console.log('h');
    try {
      const filters = req.query;
      const listings = await listingService.findAll(filters);
      res.json({
        success: true,
        count: listings.length,
        data: listings
      });
    } catch (error) {
      next(error);
    }
  },

  // Get a single listing by ID
  async getListingById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const listing = await listingService.findById(id);
      
      if (!listing) {
        throw new NotFoundError(`Listing with ID ${id} not found`);
      }
      
      res.json({
        success: true,
        data: listing
      });
    } catch (error) {
      next(error);
    }
  },

  // Create a new listing
  async createListing(req: Request, res: Response, next: NextFunction) {
    try {
      const listingData: ListingCreateDTO = req.body;
      const newListing = await listingService.create(listingData);
      
      res.status(201).json({
        success: true,
        data: newListing
      });
    } catch (error) {
      next(error);
    }
  },

  // Update an existing listing
  async updateListing(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const listingData: ListingUpdateDTO = req.body;
      
      const updatedListing = await listingService.update(id, listingData);
      
      if (!updatedListing) {
        throw new NotFoundError(`Listing with ID ${id} not found`);
      }
      
      res.json({
        success: true,
        data: updatedListing
      });
    } catch (error) {
      next(error);
    }
  },

  // Delete a listing
  async deleteListing(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const deleted = await listingService.delete(id);
      
      if (!deleted) {
        throw new NotFoundError(`Listing with ID ${id} not found`);
      }
      
      res.json({
        success: true,
        message: `Listing with ID ${id} deleted successfully`
      });
    } catch (error) {
      next(error);
    }
  }
};
