// import { CronJob } from "cron";
// import { prisma } from "../utils/prisma";
// import {
//   ListingSource,
//   ListingIntent,
//   StandardizedListing,
// } from "../types/listing.types";
// import { fetchService } from "../services/scrape.service";
// import { processListingsBatchWithOpenAI } from "../services/processing.service";
// import logger from "../utils/logger";

// const CRON_JOB_INTERVAL = "*/5 * * * *"; // runs every five minutes
// const BATCH_SIZE = 3; // Number of listings to process at a time
// const MAX_LISTINGS_TO_SCRAPE = 3; // Maximum number of listings to scrape per cron job
// const MAX_RETRIES = 3; // Maximum number of retries for failed operations
// const RETRY_DELAY = 1000; // Delay between retries in milliseconds
// const CITIES = ["seattle"]; // Add more cities as needed

// // Helper function to delay execution
// const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// // Helper function to retry failed operations
// async function retryOperation<T>(
//   operation: () => Promise<T>,
//   maxRetries: number = MAX_RETRIES
// ): Promise<T> {
//   let lastError: Error | null = null;

//   for (let i = 0; i < maxRetries; i++) {
//     try {
//       return await operation();
//     } catch (error) {
//       lastError = error as Error;
//       logger.warn(
//         `Operation failed (attempt ${i + 1}/${maxRetries}): ${error}`
//       );
//       if (i < maxRetries - 1) {
//         await delay(RETRY_DELAY * Math.pow(2, i)); // Exponential backoff
//       }
//     }
//   }

//   throw lastError;
// }

// // Run every 5 minutes
// const job = new CronJob(
//   CRON_JOB_INTERVAL,
//   async () => {
//     const startTime = Date.now();
//     logger.info("Starting cron job for listing updates");

//     try {
//       const allListings = [];

//       // Step 1: Scrape listings for each city in parallel
//       for (const city of CITIES) {
//         logger.info(`Starting parallel scraping for ${city}`);

//         // Scrape Craigslist and Facebook in parallel
//         // const [craigslistListings, facebookListings] = await Promise.all([
//         const [facebookListings] = await Promise.all([
//           // retryOperation(() =>
//           //   fetchService.scrapeCraigslist({
//           //     location: city,
//           //     maxListings: MAX_LISTINGS_TO_SCRAPE,
//           //   })
//           // ),
//           retryOperation(() =>
//             fetchService.scrapeFacebook({
//               groupId: "577160885692636", // Seattle Housing group
//               maxPosts: MAX_LISTINGS_TO_SCRAPE,
//             })
//           ),
//         ]);

//         logger.info(
//           `Successfully scraped ${facebookListings.length} Facebook listings for ${city}`
//         );

//         allListings.push(...facebookListings);

//         // logger.info(
//         //   `Successfully scraped ${craigslistListings.length} Craigslist listings and ${facebookListings.length} Facebook listings for ${city}`
//         // );

//         // allListings.push(...craigslistListings, ...facebookListings);
//       }

//       logger.info(`Total listings scraped: ${allListings.length}`);

//       // Step 2: Process listings in parallel batches
//       logger.info(
//         `Processing ${allListings.length} listings in batches of ${BATCH_SIZE}`
//       );
//       const standardizedListings = await processListingsBatchWithOpenAI(
//         allListings,
//         BATCH_SIZE
//       );
//       logger.info(
//         `Successfully standardized ${standardizedListings.length} listings`
//       );

//       // Step 3: Database operations
//       logger.info("Starting database operations");

//       // Use a transaction to ensure atomicity
//       await prisma.$transaction(async (tx) => {
//         // Delete all existing listings
//         logger.info("Deleting existing listings");
//         const deletedCount = await tx.listing.deleteMany({});
//         logger.info(`Deleted ${deletedCount.count} existing listings`);

//         // Insert new listings in batches
//         logger.info(`Inserting ${standardizedListings.length} new listings`);
//         for (let i = 0; i < standardizedListings.length; i += BATCH_SIZE) {
//           const batch = standardizedListings.slice(i, i + BATCH_SIZE);
//           logger.info(
//             `Processing batch ${i / BATCH_SIZE + 1} of ${Math.ceil(
//               standardizedListings.length / BATCH_SIZE
//             )}`
//           );
//           await Promise.all(
//             batch.map((listing) =>
//               tx.listing.create({
//                 data: {
//                   title: listing.title,
//                   description: listing.description,
//                   address_street: listing.address.street,
//                   address_city: listing.address.city,
//                   address_state: listing.address.state,
//                   address_postalCode: listing.address.postalCode,
//                   address_country: listing.address.country,
//                   price: Number(listing.price),
//                   availableFrom: listing.availableFrom,
//                   availableTo: listing.availableTo,
//                   rooms: listing.rooms,
//                   bathrooms: listing.bathrooms,
//                   amenities: listing.amenities,
//                   contactMethod: listing.contactMethod,
//                   images: listing.images,
//                   parking: listing.parking,
//                   gender_preference: listing.gender_preference,
//                   post_time: listing.post_time,
//                   post_url: listing.post_url,
//                   source: listing.post_url.includes("craigslist")
//                     ? ListingSource.CRAIGSLIST
//                     : ListingSource.FACEBOOK,
//                   intent: ListingIntent.OFFERING,
//                   casava_id: listing.casava_id,
//                   source_id: listing.source_id,
//                   created_at: new Date(),
//                   updated_at: new Date(),
//                 },
//               })
//             )
//           );
//           logger.info(`Successfully inserted batch ${i / BATCH_SIZE + 1}`);
//         }
//       });

//       const endTime = Date.now();
//       const duration = (endTime - startTime) / 1000;
//       logger.info(
//         `Cron job completed successfully in ${duration} seconds. Processed ${standardizedListings.length} listings.`
//       );
//     } catch (error) {
//       logger.error("Cron job failed:", error);
//       // You might want to add error reporting/alerting here
//     }
//   },
//   null, // onComplete
//   true, // start
//   "America/New_York", // timezone
//   null, // context
//   true // runOnInit - This makes it run immediately when started);
// );

// // Start the cron job
// job.start();
// logger.info("Cron job started.");
