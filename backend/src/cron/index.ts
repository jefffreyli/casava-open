import { fetchService } from "../services/fetch.service";

// CRON job
// - scrape 35 listings 

(async () => {
  // Scrape Seattle listings
  await fetchService.scrapeCraigslist({
    location: "seattle",
    maxListings: 300
  });

  // Scrape NYC listings
  // await fetchService.scrapeCraigslist({
  //   location: "nyc",
  //   searchTerm: "sublet",
  //   category: "housing",
  //   maxListings: 35,
  //   searchDistance: 5,
  // });
})();
