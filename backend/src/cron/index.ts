import { fetchService } from '../services/fetch.service';

(async () => {
  await fetchService.scrapeCraigslist({
    location: "seattle",
    searchTerm: "sublet",
    category: "hhh",
    maxListings: 35,
    searchDistance: 6.1,
  });
})();