import puppeteer from 'puppeteer';
import { prisma } from '../../utils/prisma';
import { ListingSource } from '../../types';

interface listingResult {
    id: string;
    url: string;
}

const searchCraigslist = async ({ location, maxListings }: { location: string; maxListings: number }) => {
    const searchURL = `https://${location}.craigslist.org/search/sub?hasPic=1&bundleDuplicates=1`;
    console.log(`Scraping Craigslist with URL: ${searchURL}`);
    
    try {
      // Launch a headless browser
      const browser = await puppeteer.launch({
        headless: true, // Use headless mode
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      
      // Create a new page
      const page = await browser.newPage();
      
      // Forward console logs from browser to Node.js process
      page.on('console', msg => console.log(msg.text()));
      
      // Set user agent to avoid being detected as bot
      await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36');
      
      // Navigate to the search URL
      await page.goto(searchURL, { waitUntil: 'networkidle2' });
      
      // Extract the listings from the page
      const searchListings = await page.evaluate((maxResults: number | undefined) => {
        const extractListingDetails = (element: Element): listingResult | null => {
          try {
            // Extract the listing ID from data-pid attribute
            const listingId = element.getAttribute('data-pid') || '';
            
            // Extract the link to the full listing
            const linkElement = element.querySelector('a.cl-app-anchor') || element.querySelector('a[href*="craigslist.org"]');
            const url = linkElement?.getAttribute('href') || '';
            
            const searchListing = {
              id: listingId,
              url: url,
            };

            return searchListing;
          } catch (error) {
            console.error('Error extracting listing details:', error);
            return null;
          }
        };
        
        // Use a more comprehensive selector
        const listingElements = document.querySelectorAll('.cl-search-result');
        const listingDetails = Array.from(listingElements).map(extractListingDetails);
        console.log(`Found ${listingDetails.length} total listing elements`);

        // Extract details from each listing element
        const listings = listingDetails.filter((listing): listing is listingResult => listing !== null);

        // Return the extracted listings
        return listings.slice(0, maxResults);
      }, maxListings);

      // Close the browser
      await browser.close();
      
      console.log(`Successfully mapped ${searchListings.length} Craigslist listings`);
      return searchListings;
    } catch (error) {
      console.error('Error scraping Craigslist with puppeteer:', error);
      throw error;
    }
};

const filterListings = async (searchedListings: listingResult[], location: string, source: ListingSource) => {

    // Get all the external_ids from the searched listings
    const externalIds = searchedListings.map(listing => listing.id);
    
    // Query the database for listings with these external_ids, location and source
    const existingListings = await prisma.listing.findMany({
        where: {
            external_id: {
                in: externalIds
            },
            location: {
                contains: location
            },
            source: source
        },
        select: {
            external_id: true
        }
    });
    
    // Create a set of existing external_ids for faster lookup
    const existingExternalIds = new Set(existingListings.map(listing => listing.external_id));
    
    // Filter out listings that already exist in the database
    const newListings = searchedListings.filter(listing => !existingExternalIds.has(listing.id));
    
    console.log(`Filtered out ${searchedListings.length - newListings.length} existing listings. Found ${newListings.length} new listings.`);
    
    // Find and delete listings that have the same location and source but aren't in searchedListings
    // This removes listings that are no longer available on Craigslist
    const deletedListings = await prisma.listing.deleteMany({
        where: {
            location: {
                contains: location
            },
            source: source,
            external_id: {
                notIn: externalIds
            }
        }
    });
    
    console.log(`Deleted ${deletedListings.count} listings that are no longer available.`);
    
    return newListings;
};

const scrapeListing = async(listing: listingResult) => {
    try {
        // Launch a headless browser
        const browser = await puppeteer.launch({
          headless: true, // Use headless mode
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        // Create a new page
        const page = await browser.newPage();
        
        // Forward console logs from browser to Node.js process
        page.on('console', msg => console.log(msg.text()));
        
        // Set user agent to avoid being detected as bot
        await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36');
        
        // Navigate to the search URL
        await page.goto(listing.url, { waitUntil: 'networkidle2' });
        
        // Extract the listings from the page
        const listingDetails = await page.evaluate(() => {
            const listingBody = document.querySelectorAll('#postingbody');
            const listingDescription = Array.from(listingBody).map((body) => body.textContent?.trim()).join('').replace('QR Code Link to This Post\n            \n        \n', '');
            
            const listingTitle = document.querySelector('#titletextonly')?.textContent?.trim() || '';
            const price = document.querySelector('.price')?.textContent?.trim() || '';
            return { listingDescription, listingTitle, price };
        });

        console.log(listingDetails);
        
        // Close the browser
        await browser.close();
        return listingDetails;
    
    } catch (error) {
        console.error('Error scraping Craigslist with puppeteer:', error);
        throw error;
    }
    // return listing;
}

export default {
    searchCraigslist,
    filterListings,
    scrapeListing
}