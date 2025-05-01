import { fetchService } from "../services/fetch.service";
import CraigslistService from "../services/scraping/craigslist/puppeteerScraper";

// CRON job v1 Basic Flow: SEATTLE, EVERY HOUR
// - scrape 35 listings and get links & IDs
// - filter listings with already cached listings in DB by searching post IDs
// - delete listings from DB that are no longer available
// - scrape new listing pages (ones filtered out)
// - parse new listing data using NLP
// - save parsed data to DB

(async () => {
  const listingDetails = await CraigslistService.scrapeListing({
    id: "",
    url: "https://seattle.craigslist.org/est/sub/d/woodinville-furnished-room-for-rent/7842122423.html",
  });
  console.log(listingDetails);
  await CraigslistService.parseListing(listingDetails);
  // Scrape Seattle listings
  // await fetchService.scrapeCraigslist({
  //   location: "seattle",
  //   maxListings: 300
  // });

  // Scrape NYC listings
  // await fetchService.scrapeCraigslist({
  //   location: "nyc",
  //   searchTerm: "sublet",
  //   category: "housing",
  //   maxListings: 35,
  //   searchDistance: 5,
  // });
})();
