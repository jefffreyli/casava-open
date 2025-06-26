# Airbnb Scraper

This module implements an Airbnb scraper using the Apify platform instead of Brightdata. It follows the same interface pattern as other scrapers in the system.

## Overview

The Airbnb scraper uses the Apify actor `caprolok/airbnb-scraper` to fetch rental listings from Airbnb. Unlike the Craigslist scraper which uses Brightdata for browser automation, this scraper leverages Apify's managed scraping infrastructure.

## Configuration

### Environment Variables

- `APIFY_API_TOKEN`: Your Apify API token (required)

### Source Configuration

When creating a Source record in the database, set:
- `type`: `"airbnb"`
- `url`: Location search string (e.g., "Chicago, Illinois, United States")
- `city`: The city name for the source
- `maxPosts`: Maximum number of listings to scrape (default: 20)

## Usage

The scraper is automatically integrated into the system through the `scraperFactory.ts`. To use it:

1. Ensure `APIFY_API_TOKEN` is set in your environment
2. Create a Source record with `type: "airbnb"`
3. The system will automatically use the Airbnb scraper for that source

## Implementation Details

### Key Methods

- `getLatestItems()`: Runs the Apify actor to fetch listings
- `getItemDetails()`: Processes the raw Apify data into detailed items
- `normalize()`: Standardizes the data for LLM processing

### Data Flow

1. **Apify Actor Execution**: The scraper runs the `caprolok/airbnb-scraper` actor with location keywords
2. **Data Transformation**: Apify results are transformed into the system's `RawItem` format
3. **Detail Processing**: Raw items are converted to `DetailedItem` format
4. **Normalization**: Data is standardized for LLM processing

### Apify Actor Configuration

The scraper uses the following Apify actor input:

```javascript
{
  "keywords": ["Chicago, Illinois, United States"],
  "proxyConfiguration": {
    "useApifyProxy": true
  },
  "maxListings": 10,
  "maxReviews": 0,
  "includeCalendar": false,
  "includeAmenities": true,
  "includeHostInfo": false
}
```

## Testing

Run the integration tests:

```bash
cd backend
yarn test src/sources/airbnb/integration.test.ts
```

Note: Tests require a valid `APIFY_API_TOKEN` to run successfully.

## Error Handling

The scraper includes comprehensive error handling:
- API token validation
- Apify actor execution errors
- Data transformation errors
- Graceful fallbacks for missing data

## Limitations

- Requires an active Apify account and API token
- Subject to Apify's rate limits and pricing
- Depends on the external `caprolok/airbnb-scraper` actor
- May not capture real-time availability data

## Comparison with Other Scrapers

| Feature | Airbnb (Apify) | Craigslist (Brightdata) |
|---------|----------------|-------------------------|
| Infrastructure | Managed (Apify) | Self-hosted (Brightdata) |
| Browser Automation | No | Yes |
| Rate Limiting | Apify managed | Self-managed |
| Cost | Per Apify compute unit | Per Brightdata session |
| Data Freshness | Depends on actor | Real-time |
| Customization | Limited to actor config | Full control | 