"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const puppeteer_1 = __importDefault(require("puppeteer"));
const prisma_1 = require("../../utils/prisma");
const zod_1 = require("zod");
const zod_to_json_schema_1 = require("zod-to-json-schema");
const ollama_1 = __importDefault(require("ollama"));
const searchCraigslist = (_a) => __awaiter(void 0, [_a], void 0, function* ({ location, maxListings }) {
    const searchURL = `https://${location}.craigslist.org/search/sub?hasPic=1&bundleDuplicates=1`;
    console.log(`Scraping Craigslist with URL: ${searchURL}`);
    try {
        // Launch a headless browser
        const browser = yield puppeteer_1.default.launch({
            headless: true, // Use headless mode
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        // Create a new page
        const page = yield browser.newPage();
        // Forward console logs from browser to Node.js process
        page.on('console', msg => console.log(msg.text()));
        // Set user agent to avoid being detected as bot
        yield page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36');
        // Navigate to the search URL
        yield page.goto(searchURL, { waitUntil: 'networkidle2' });
        // Extract the listings from the page
        const searchListings = yield page.evaluate((maxResults) => {
            const extractListingDetails = (element) => {
                try {
                    // Extract the listing ID from data-pid attribute
                    const listingId = element.getAttribute('data-pid') || '';
                    // Extract the link to the full listing
                    const linkElement = element.querySelector('a.cl-app-anchor') || element.querySelector('a[href*="craigslist.org"]');
                    const url = (linkElement === null || linkElement === void 0 ? void 0 : linkElement.getAttribute('href')) || '';
                    const searchListing = {
                        id: listingId,
                        url: url,
                    };
                    return searchListing;
                }
                catch (error) {
                    console.error('Error extracting listing details:', error);
                    return null;
                }
            };
            // Use a more comprehensive selector
            const listingElements = document.querySelectorAll('.cl-search-result');
            const listingDetails = Array.from(listingElements).map(extractListingDetails);
            console.log(`Found ${listingDetails.length} total listing elements`);
            // Extract details from each listing element
            const listings = listingDetails.filter((listing) => listing !== null);
            // Return the extracted listings
            return listings.slice(0, maxResults);
        }, maxListings);
        // Close the browser
        yield browser.close();
        console.log(`Successfully mapped ${searchListings.length} Craigslist listings`);
        return searchListings;
    }
    catch (error) {
        console.error('Error scraping Craigslist with puppeteer:', error);
        throw error;
    }
});
const filterListings = (searchedListings, location, source) => __awaiter(void 0, void 0, void 0, function* () {
    // Get all the external_ids from the searched listings
    const externalIds = searchedListings.map(listing => listing.id);
    // Query the database for listings with these external_ids, location and source
    const existingListings = yield prisma_1.prisma.listing.findMany({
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
    const deletedListings = yield prisma_1.prisma.listing.deleteMany({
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
});
const scrapeListing = (listing) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Launch a headless browser
        const browser = yield puppeteer_1.default.launch({
            headless: true, // Use headless mode
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        // Create a new page
        const page = yield browser.newPage();
        // Forward console logs from browser to Node.js process
        page.on('console', msg => console.log(msg.text()));
        // Set user agent to avoid being detected as bot
        yield page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36');
        // Navigate to the search URL
        yield page.goto(listing.url, { waitUntil: 'networkidle2' });
        // Extract the listings from the page
        const listingDetails = yield page.evaluate((listing) => {
            var _a, _b, _c, _d;
            // Convert NodeListOf to array explicitly for TypeScript
            const listingBodyElements = document.querySelectorAll('#postingbody');
            const listingBodyArray = Array.from(listingBodyElements);
            const description = listingBodyArray.map((body) => { var _a; return (_a = body.textContent) === null || _a === void 0 ? void 0 : _a.trim(); }).join('').replace('QR Code Link to This Post\n            \n        \n', '');
            const title = ((_b = (_a = document.querySelector('#titletextonly')) === null || _a === void 0 ? void 0 : _a.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '';
            const price = ((_d = (_c = document.querySelector('.price')) === null || _c === void 0 ? void 0 : _c.textContent) === null || _d === void 0 ? void 0 : _d.trim()) || '';
            const thumbElements = document.querySelectorAll('.thumb');
            const images = thumbElements ? Array.from(thumbElements).map(img => img.getAttribute('href') || '') : [];
            const importantElements = document.querySelectorAll('.important');
            const attributes = importantElements ? Array.from(importantElements).map(imp => { var _a; return ((_a = imp.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || ''; }) : [];
            return { id: listing.id, url: listing.url, description, title, price, images, attributes };
        }, listing);
        // Close the browser
        yield browser.close();
        return listingDetails;
    }
    catch (error) {
        console.error('Error scraping Craigslist with puppeteer:', error);
        throw error;
    }
});
const ParsedListingSchema = zod_1.z.object({
    id: zod_1.z.string(),
    price: zod_1.z.string(),
    price_negotiable: zod_1.z.boolean().optional(),
    property_type: zod_1.z.string(),
    bedrooms: zod_1.z.number().optional(),
    bathrooms: zod_1.z.number().optional(),
    available_from: zod_1.z.string().date(),
    available_until: zod_1.z.string().date(),
    utilities_included: zod_1.z.boolean().optional(),
    parking: zod_1.z.boolean().optional(),
    gender_preference: zod_1.z.enum(['N/A', 'Male', 'Female']),
    security_deposit: zod_1.z.string().optional(),
    description: zod_1.z.string(),
    square_feet: zod_1.z.number().optional()
});
const parseListing = (listing) => __awaiter(void 0, void 0, void 0, function* () {
    console.log(new Date().toISOString().split('T')[0]);
    const response = yield ollama_1.default.chat({
        model: 'gemma3:1b',
        messages: [
            { role: 'system', content: `You are a filter system for Craigslist listings that parses description and listing detail data into a structured JSON object. "BR" represents Bedrooms and "Ba" represents bathrooms. Today's date is ${new Date().toISOString().split('T')[0]}. Be realistic with the dates and if it is not specified just put today's date for both fields "available_from" and "available_until". Try to use inferences from the description and attributes to fill in missing fields. IF YOU ARE NOT COMPLETELY SURE ON A FIELD, DO NOT FILL IT IN.` },
            { role: 'user', content: `Title: ${listing.title}\nPrice: ${listing.price}\nDescription: ${listing.description}\nAttributes: ${listing.attributes.join(', ')}` },
        ],
        format: (0, zod_to_json_schema_1.zodToJsonSchema)(ParsedListingSchema),
    });
    const parsedListing = ParsedListingSchema.parse(JSON.parse(response.message.content));
    console.log(parsedListing);
    return listing;
});
exports.default = {
    searchCraigslist,
    filterListings,
    scrapeListing,
    parseListing
};
