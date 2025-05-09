// import puppeteer from "puppeteer";
// import { prisma } from "../../../utils/prisma";
// import { ListingSource } from "../../../types";
// import { z } from "zod";
// import { zodToJsonSchema } from "zod-to-json-schema";
// import ollama from "ollama";

// interface listingResult {
//   id: string;
//   url: string;
// }

// interface ScrapedListing {
//   id: string;
//   url: string;
//   description: string;
//   title: string;
//   price: string;
//   images: string[];
//   attributes: string[];
// }

// const searchCraigslist = async ({
//   location,
//   maxListings,
// }: {
//   location: string;
//   maxListings: number;
// }) => {
//   const searchURL = `https://${location}.craigslist.org/search/sub?hasPic=1&bundleDuplicates=1`;
//   console.log(`Scraping Craigslist with URL: ${searchURL}`);

//   try {
//     // Launch a headless browser
//     const browser = await puppeteer.launch({
//       headless: true, // Use headless mode
//       args: ["--no-sandbox", "--disable-setuid-sandbox"],
//     });

//     // Create a new page
//     const page = await browser.newPage();

//     // Forward console logs from browser to Node.js process
//     page.on("console", (msg) => console.log(msg.text()));

//     // Set user agent to avoid being detected as bot
//     await page.setUserAgent(
//       "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36"
//     );

//     // Navigate to the search URL
//     await page.goto(searchURL, { waitUntil: "networkidle2" });

//     // Extract the listings from the page
//     const searchListings = await page.evaluate(
//       (maxResults: number | undefined) => {
//         const extractListingDetails = (
//           element: Element
//         ): listingResult | null => {
//           try {
//             // Extract the listing ID from data-pid attribute
//             const listingId = element.getAttribute("data-pid") || "";

//             // Extract the link to the full listing
//             const linkElement =
//               element.querySelector("a.cl-app-anchor") ||
//               element.querySelector('a[href*="craigslist.org"]');
//             const url = linkElement?.getAttribute("href") || "";

//             const searchListing = {
//               id: listingId,
//               url: url,
//             };

//             return searchListing;
//           } catch (error) {
//             console.error("Error extracting listing details:", error);
//             return null;
//           }
//         };

//         // Use a more comprehensive selector
//         const listingElements = document.querySelectorAll(".cl-search-result");
//         const listingDetails = Array.from(listingElements).map(
//           extractListingDetails
//         );
//         console.log(`Found ${listingDetails.length} total listing elements`);

//         // Extract details from each listing element
//         const listings = listingDetails.filter(
//           (listing): listing is listingResult => listing !== null
//         );

//         // Return the extracted listings
//         return listings.slice(0, maxResults);
//       },
//       maxListings
//     );

//     // Close the browser
//     await browser.close();

//     console.log(
//       `Successfully mapped ${searchListings.length} Craigslist listings`
//     );
//     return searchListings;
//   } catch (error) {
//     console.error("Error scraping Craigslist with puppeteer:", error);
//     throw error;
//   }
// };

// const filterListings = async (
//   searchedListings: listingResult[],
//   location: string,
//   source: ListingSource
// ) => {
//   // Get all the external_ids from the searched listings
//   const externalIds = searchedListings.map((listing) => listing.id);

//   // Query the database for listings with these external_ids, location and source
//   const existingListings = await prisma.listing.findMany({
//     where: {
//       external_id: {
//         in: externalIds,
//       },
//       location: {
//         contains: location,
//       },
//       source: source,
//     },
//     select: {
//       external_id: true,
//     },
//   });

//   // Create a set of existing external_ids for faster lookup
//   const existingExternalIds = new Set(
//     existingListings.map((listing) => listing.external_id)
//   );

//   // Filter out listings that already exist in the database
//   const newListings = searchedListings.filter(
//     (listing) => !existingExternalIds.has(listing.id)
//   );

//   console.log(
//     `Filtered out ${
//       searchedListings.length - newListings.length
//     } existing listings. Found ${newListings.length} new listings.`
//   );

//   // Find and delete listings that have the same location and source but aren't in searchedListings
//   // This removes listings that are no longer available on Craigslist
//   const deletedListings = await prisma.listing.deleteMany({
//     where: {
//       location: {
//         contains: location,
//       },
//       source: source,
//       external_id: {
//         notIn: externalIds,
//       },
//     },
//   });

//   console.log(
//     `Deleted ${deletedListings.count} listings that are no longer available.`
//   );

//   return newListings;
// };

// const scrapeListing = async (
//   listing: listingResult
// ): Promise<ScrapedListing> => {
//   try {
//     // Launch a headless browser
//     const browser = await puppeteer.launch({
//       headless: true, // Use headless mode
//       args: ["--no-sandbox", "--disable-setuid-sandbox"],
//     });

//     // Create a new page
//     const page = await browser.newPage();

//     // Forward console logs from browser to Node.js process
//     page.on("console", (msg) => console.log(msg.text()));

//     // Set user agent to avoid being detected as bot
//     await page.setUserAgent(
//       "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36"
//     );

//     // Navigate to the search URL
//     await page.goto(listing.url, { waitUntil: "networkidle2" });

//     // Extract the listings from the page
//     const listingDetails = await page.evaluate((listing: listingResult) => {
//       // Convert NodeListOf to array explicitly for TypeScript
//       const listingBodyElements: NodeListOf<Element> =
//         document.querySelectorAll("#postingbody");
//       const listingBodyArray: Element[] = Array.from(listingBodyElements);
//       const description = listingBodyArray
//         .map((body) => body.textContent?.trim())
//         .join("")
//         .replace("QR Code Link to This Post\n            \n        \n", "");

//       const title =
//         document.querySelector("#titletextonly")?.textContent?.trim() || "";
//       const price = document.querySelector(".price")?.textContent?.trim() || "";

//       const thumbElements = document.querySelectorAll(".thumb");
//       const images = thumbElements
//         ? Array.from(thumbElements).map((img) => img.getAttribute("href") || "")
//         : [];

//       const importantElements = document.querySelectorAll(".important");
//       const attributes = importantElements
//         ? Array.from(importantElements).map(
//             (imp) => imp.textContent?.trim() || ""
//           )
//         : [];

//       return {
//         id: listing.id,
//         url: listing.url,
//         description,
//         title,
//         price,
//         images,
//         attributes,
//       };
//     }, listing);

//     // Close the browser
//     await browser.close();
//     return listingDetails;
//   } catch (error) {
//     console.error("Error scraping Craigslist with puppeteer:", error);
//     throw error;
//   }
// };

// const ParsedListingSchema = z.object({
//   id: z.string(),
//   price: z.string(),
//   price_negotiable: z.boolean().optional(),
//   property_type: z.string(),
//   bedrooms: z.number().optional(),
//   bathrooms: z.number().optional(),
//   available_from: z.string().date(),
//   available_until: z.string().date(),
//   utilities_included: z.boolean().optional(),
//   parking: z.boolean().optional(),
//   gender_preference: z.enum(["N/A", "Male", "Female"]),
//   security_deposit: z.string().optional(),
//   description: z.string(),
//   square_feet: z.number().optional(),
// });

// const parseListing = async (listing: ScrapedListing) => {
//   console.log(new Date().toISOString().split("T")[0]);
//   const response = await ollama.chat({
//     model: "gemma3:1b",
//     messages: [
//       {
//         role: "system",
//         content: `You are a filter system for Craigslist listings that parses description and listing detail data into a structured JSON object. "BR" represents Bedrooms and "Ba" represents bathrooms. Today's date is ${
//           new Date().toISOString().split("T")[0]
//         }. Be realistic with the dates and if it is not specified just put today's date for both fields "available_from" and "available_until". Try to use inferences from the description and attributes to fill in missing fields. IF YOU ARE NOT COMPLETELY SURE ON A FIELD, DO NOT FILL IT IN.`,
//       },
//       {
//         role: "user",
//         content: `Title: ${listing.title}\nPrice: ${
//           listing.price
//         }\nDescription: ${
//           listing.description
//         }\nAttributes: ${listing.attributes.join(", ")}`,
//       },
//     ],
//     format: zodToJsonSchema(ParsedListingSchema),
//   });

//   const parsedListing = ParsedListingSchema.parse(
//     JSON.parse(response.message.content)
//   );
//   console.log(parsedListing);

//   return listing;
// };

// export default {
//   searchCraigslist,
//   filterListings,
//   scrapeListing,
//   parseListing,
// };
