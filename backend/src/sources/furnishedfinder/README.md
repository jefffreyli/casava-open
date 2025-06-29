# Furnished Finder Apify Scraper

This scraper uses Apify's Furnished Finder actor to fetch listings from furnishedfinder.com.

## Usage

- Implements the IScraper interface.
- Requires `APIFY_API_TOKEN` in your environment variables.
- Used via the scraper factory with source type `furnishedfinder`.

## Actor

- Actor ID: `POTaFB5RrTeBTFxWI`
- Input: `{ url, proxyConfiguration, host_profile }`

## Output

- Maps Apify dataset items to RawItem and DetailedItem for downstream processing.
