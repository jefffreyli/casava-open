// import puppeteer from "puppeteer";
// import { randomUUID } from "crypto";
// import {
//   ListingSource,
//   ListingIntent,
//   StandardizedListing,
//   ContactMethod,
// } from "../../../types/listing.types";

// interface ApifyCraigslistOptions {
//   location: string;
//   maxListings?: number;
// }

// export async function scrapeCraigslist({
//   location,
//   maxListings,
// }: ApifyCraigslistOptions): Promise<StandardizedListing[]> {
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

//     // Define a type for our listing data from the page
//     type ScrapedListing = {
//       id: string;
//       title: string;
//       price: string;
//       url: string;
//       location?: string;
//       bedrooms?: number | null;
//       bathrooms?: number | null;
//       sqft?: number | null;
//       imageUrl?: string;
//       description?: string;
//       postedOn: string;
//     };

//     // Extract the listings from the page
//     const scrapedListings = await page.evaluate(
//       (maxResults: number | undefined) => {
//         const extractListingDetails = (
//           element: Element
//         ): ScrapedListing | null => {
//           try {
//             // Extract the listing ID from data-pid attribute
//             const listingId = element.getAttribute("data-pid") || "";

//             // Extract the title - available in both title attribute and label span
//             const titleAttribute = element.getAttribute("title") || "";
//             const titleLabel = element.querySelector(".label");
//             const title =
//               titleLabel?.textContent?.trim() || titleAttribute || "";

//             // Extract the price from the priceinfo span
//             const priceElement = element.querySelector(".priceinfo");
//             const price =
//               priceElement?.textContent?.trim()?.replace("$", "") || "";

//             // Extract the link to the full listing
//             const linkElement =
//               element.querySelector("a.cl-app-anchor") ||
//               element.querySelector('a[href*="craigslist.org"]');
//             const url = linkElement?.getAttribute("href") || "";

//             // Extract the image URL from the img tag
//             const imgElement = element.querySelector("img");
//             const imageUrl = imgElement?.getAttribute("src") || "";

//             // Extract housing metadata (beds, baths, sqft)
//             const housingMetaElement = element.querySelector(".housing-meta");
//             let beds = null;
//             let baths = null;
//             let sqft = null;

//             if (housingMetaElement) {
//               const housingText = housingMetaElement.textContent?.trim() || "";

//               // Extract bedrooms (e.g., "1br")
//               const bedroomElement =
//                 housingMetaElement.querySelector(".post-bedrooms");
//               const bedroomText = bedroomElement?.textContent?.trim() || "";
//               const bedsMatch =
//                 bedroomText.match(/(\d+)br/) || housingText.match(/(\d+)br/);
//               if (bedsMatch) beds = parseInt(bedsMatch[1]);

//               // Extract square footage (e.g., "750ft2")
//               const sqftElement =
//                 housingMetaElement.querySelector(".post-sqft");
//               const sqftText = sqftElement?.textContent?.trim() || "";
//               const sqftMatch =
//                 sqftText.match(/(\d+)ft/) || housingText.match(/(\d+)ft/);
//               if (sqftMatch) sqft = parseInt(sqftMatch[1]);

//               // Bathrooms are often not explicitly listed, but can be inferred or parsed from description later
//             }

//             // Extract location from metadata
//             const metaElement = element.querySelector(".meta");
//             let location = "";

//             if (metaElement) {
//               // Remove any child elements like spans
//               const childElements = Array.from(metaElement.children);
//               let metaText = metaElement.textContent?.trim() || "";

//               // Remove dates and housing info
//               childElements.forEach((child) => {
//                 if (
//                   child.classList.contains("housing-meta") ||
//                   child.classList.contains("separator")
//                 ) {
//                   const childText = child.textContent?.trim() || "";
//                   metaText = metaText.replace(childText, "");
//                 }
//               });

//               // Date format is usually like "4/14"
//               metaText = metaText.replace(/\d+\/\d+/, "").trim();

//               // What's left should be the location
//               location = metaText;
//             }

//             // Extract posting date if available
//             const metaDateMatch = metaElement?.textContent?.match(/(\d+\/\d+)/);
//             const postedDateStr = metaDateMatch ? metaDateMatch[1] : "";

//             // Convert MM/DD to proper date (assuming current year)
//             let postedOn = new Date().toISOString();
//             if (postedDateStr) {
//               const [month, day] = postedDateStr
//                 .split("/")
//                 .map((num) => parseInt(num));
//               const currentYear = new Date().getFullYear();
//               const date = new Date(currentYear, month - 1, day);
//               postedOn = date.toISOString();
//             }

//             const scrapedListing = {
//               id: listingId,
//               title: title,
//               price: price,
//               url: url,
//               location: location,
//               bedrooms: beds,
//               bathrooms: baths,
//               sqft: sqft,
//               imageUrl: imageUrl,
//               description: title, // Using title as initial description, full description would be on detail page
//               postedOn: postedOn,
//             };

//             return scrapedListing;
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
//           (listing): listing is ScrapedListing => listing !== null
//         );

//         // Return the extracted listings
//         return listings.slice(0, maxResults);
//       },
//       maxListings
//     );

//     // Close the browser
//     await browser.close();

//     // Convert scraped listings to StandardizedListing format
//     const now = new Date();
//     const availableFrom = new Date(now.getFullYear(), now.getMonth() + 1, 1);
//     const availableUntil = new Date(now.getFullYear(), now.getMonth() + 2, 1);

//     // Map the scraped results to StandardizedListing format
//     const mappedListings: StandardizedListing[] = scrapedListings.map(
//       (listing: ScrapedListing) => {
//         return {
//           id: listing.id || randomUUID(),
//           title: listing.title || "Apartment for rent",
//           description: listing.description || "",
//           address: {
//             street: "Not specified",
//             city: location,
//             state: "WA",
//             postalCode: 98101,
//             country: "USA",
//           },
//           price: parseFloat(listing.price) || 0,
//           availableFrom: availableFrom,
//           availableTo: availableUntil,
//           rooms: listing.bedrooms || 1,
//           bathrooms: listing.bathrooms || 1,
//           amenities: [],
//           contactMethod: ContactMethod.OTHER,
//           images: listing.imageUrl ? [listing.imageUrl] : [],
//           parking: false,
//           gender_preference: "N/A",
//           post_time: listing.postedOn,
//           post_url: listing.url,
//         };
//       }
//     );

//     console.log(
//       `Successfully mapped ${mappedListings.length} Craigslist listings`
//     );
//     return mappedListings;
//   } catch (error) {
//     console.error("Error scraping Craigslist with puppeteer:", error);
//     throw error;
//   }
// }
