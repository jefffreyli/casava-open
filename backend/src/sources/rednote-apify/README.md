# Rednote (Xiaohongshu) Apify Scraper

This directory contains the Rednote scraper implementation that uses Apify's platform to scrape Xiaohongshu (Little Red Book) posts for housing listings.

## Overview

The Rednote scraper follows the same pattern as other scrapers in the system but uses Apify's API instead of direct browser automation. It searches for posts based on keywords and extracts structured data from Rednote's API responses.

## Architecture

```
RednoteApifyScraper.getLatestItems()
├── Extract keywords from source configuration
├── Call Apify Actor with keyword search
├── Extract only post links from API response
└── Return RawItem[] with links for individual scraping

RednoteApifyScraper.getItemDetails()
├── Visit each individual post URL with browser
├── Extract full HTML content from post page
├── Parse images, title, content, author from HTML
└── Return DetailedItem with scraped HTML content
```

## Environment Variables

Add these to your `.env` file:

```bash
# Required: Your Apify API token
APIFY_API_TOKEN=apify_api_xxxxxxxxxxxxxxxxxxxxxxxxxx

# Required: The Apify Actor ID for Rednote scraping
REDNOTE_APIFY_ACTOR_ID=your-rednote-actor-id

# Required: BrightData WebSocket URL for post content scraping
BRIGHTDATA_SCRAPING_BROWSER_URL=wss://your-brightdata-websocket-url
```

## How to Get Apify Credentials

1. **Sign up for Apify**: Visit [apify.com](https://apify.com) and create an account
2. **Get API Token**: 
   - Go to Settings > Integrations > API tokens
   - Create a new token with appropriate permissions
3. **Find/Create Rednote Actor**:
   - Search Apify Store for a Rednote/Xiaohongshu scraper
   - Or deploy your own actor
   - Copy the Actor ID (format: `username/actor-name`)

## Source Configuration

When creating a source in the database, use:

```json
{
  "type": "rednote-apify",
  "name": "Shanghai Housing Search",
  "url": "https://search.example.com?keywords=上海租房,合租",
  "city": "Shanghai"
}
```

### URL Format Options

The scraper extracts keywords from the source URL in these ways:

1. **Query Parameters**: `https://example.com?q=租房&search=合租`
2. **Keywords Parameter**: `https://example.com?keywords=租房,合租`
3. **Source Name**: If no URL keywords, uses source.name
4. **City-based**: Falls back to `{city}租房,{city}合租`
5. **Default**: `["租房", "房屋出租", "合租", "住房"]`

## API Input/Output Structure

### Input (api-input-example.json)
```json
{
    "keywords": ["ai"],
    "maxItems": 20
}
```

### Output (api-output-example.json)
The Apify actor returns an array of posts with this structure:
- `item.id`: Unique post identifier
- `item.note_card.display_title`: Post title
- `item.note_card.image_list[]`: Array of images with different sizes
- `item.note_card.user`: Author information
- `item.note_card.interact_info`: Likes, comments, etc.
- `link`: Direct URL to the post
- `scrapedAt`: Timestamp when scraped

## Key Features

### HTML Content Extraction
- Visits each individual post page to get full content
- Extracts complete post text, descriptions, and metadata
- Captures all images directly from post HTML

### Image Extraction  
- Extracts all images from individual post pages
- Filters out avatars, thumbnails, and low-quality images
- Gets high-resolution images directly from post content

### Keyword Intelligence
- Supports Chinese rental keywords: 租房, 合租, 住房
- City-specific searches: `{city}租房`
- Flexible source configuration

### Browser-Based Scraping
- Uses BrightData browser pool for reliable access
- Handles Rednote's dynamic content and anti-bot measures
- Extracts author info, engagement data, and full post content

## Data Flow

```
1. Source URL → Extract Keywords
2. Keywords → Apify Actor Input  
3. Apify API Response → Extract Post Links → RawItem[]
4. Individual Post URLs → Browser Scraping → HTML Content → DetailedItem (Stage 2)
5. DetailedItem → StandardizedListingInput (Stage 3)
6. LLM Processing → StandardizedListing (Stage 4)
```

## Usage in Code

```typescript
import { getScraper } from "../scraperFactory.js";

const source = {
  type: "rednote-apify",
  url: "https://example.com?keywords=北京租房",
  city: "Beijing"
};

const scraper = getScraper(source);
const rawItems = await scraper.getLatestItems(source, 20);
const detailedItem = await scraper.getItemDetails(rawItems[0], "feed-123");
```

## Limitations

- **2-Stage Process**: Requires both Apify API calls AND individual page scraping
- **Browser Dependency**: Needs BrightData WebSocket URL for post content extraction  
- **Rate Limits**: Subject to Apify rate limits AND Rednote anti-bot measures
- **Keyword Dependency**: Requires good keyword configuration for relevant results
- **Language**: Primarily designed for Chinese content and keywords
- **Performance**: Slower than pure API approach due to individual page visits

## Future Enhancements

- [ ] Advanced keyword optimization based on city and context
- [ ] Support for user-specific searches (following specific accounts)
- [ ] Enhanced image quality scoring and selection
- [ ] Integration with Rednote's location-based search APIs
- [ ] Automatic keyword translation for international cities

## Troubleshooting

### Common Issues

1. **"APIFY_API_TOKEN is required"**
   - Add your Apify token to `.env` file
   - Ensure the token has proper permissions

2. **"Failed to scrape Rednote"**
   - Check if the Actor ID is correct
   - Verify the actor supports the input format
   - Check Apify console for run details

3. **No results returned**
   - Review keyword configuration
   - Check if keywords are relevant for target city
   - Verify maxItems parameter

4. **Poor quality results**
   - Refine keywords to be more housing-specific
   - Adjust city context in source configuration
   - Review Apify actor settings for better targeting

## Related Files

- `backend/src/sources/scraperFactory.ts` - Registers the scraper
- `backend/src/services/processing/` - LLM processing pipeline
- `backend/src/sources/IScraper.ts` - Interface definition
- `api-input-example.json` - Input format reference
- `api-output-example.json` - Output structure reference 