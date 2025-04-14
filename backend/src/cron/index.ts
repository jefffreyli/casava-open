import { fetchService } from "../services/fetch.service";

(async () => {
  // Scrape Seattle listings
  await fetchService.scrapeCraigslist({
    location: "seattle",
    searchTerm: "sublet",
    category: "hhh",
    maxListings: 35,
    searchDistance: 6.1,
  });

  // Scrape NYC listings
  await fetchService.scrapeCraigslist({
    location: "nyc",
    searchTerm: "sublet",
    category: "housing",
    maxListings: 35,
    searchDistance: 5,
  });
})();
