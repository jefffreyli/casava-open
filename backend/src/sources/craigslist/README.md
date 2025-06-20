# Craigslist Scraper Integration Tests

This directory contains the Craigslist scraper implementation and its integration tests.

## Running Integration Tests

### Quick Start

```bash
# Run all Craigslist integration tests
cd backend
npm test -- src/sources/craigslist/integration.test.ts

# Run tests in watch mode (re-runs on file changes)
npm test -- src/sources/craigslist/integration.test.ts --watch

# Run tests with verbose output
npm test -- src/sources/craigslist/integration.test.ts --verbose
```

### Using the Test Runner Script

```bash
# Make the script executable (one time setup)
chmod +x backend/run-craigslist-tests.js

# Run the tests
./backend/run-craigslist-tests.js
```

## What the Integration Tests Cover

### 1. **HTML Processing Test** (`getItemDetails`)
- Tests the complete flow of processing a real Craigslist HTML page
- Verifies price extraction from the title (`$3,249`)
- Validates image extraction and prioritization from `imgList` JavaScript variable
- Checks attribute extraction (bedrooms, bathrooms, amenities, etc.)
- Tests time extraction (posted time, updated time)
- Verifies availability date extraction and normalization with current year
- Validates JSON-LD structured data parsing
- Ensures proper text cleaning (removes QR code text, etc.)

### 2. **Data Normalization Test** (`normalize`)
- Tests conversion from `DetailedItem` to `StandardizedListingInput`
- Verifies proper field mapping and data structure
- Ensures price is correctly used from extracted data
- Tests metadata preservation for LLM processing

### 3. **Date Normalization Tests**
- Tests the `normalizeDateWithCurrentYear` function
- Handles dates like "March 15" → "March 15 2025"
- Preserves dates that already have years
- Supports various date formats (MM/DD, MM-DD, etc.)

## Test Data

The integration tests use **real Craigslist HTML** based on our previous test case:
- **Post ID**: 7859502617
- **Price**: $3,249 (extracted from title)
- **Location**: Brooklyn, NY
- **Attributes**: 1BR/1Ba, furnished, pets OK, etc.
- **Images**: 2 high-quality images from `imgList`
- **Availability**: "March 1st, 2025" (with year normalization)

## Key Features Tested

### ✅ **Price Extraction**
- Extracts price from `<span class="price">$3,249</span>` in title
- Adds price to attributes list for comprehensive extraction
- Uses extracted price in normalized output

### ✅ **Image Processing**
- Prioritizes images from `imgList` JavaScript variable (highest quality)
- Falls back to thumbnail links and generic img tags
- Deduplicates images based on base image ID
- Sorts by quality score (resolution + source context)

### ✅ **Attribute Extraction**
- Extracts from `.attrgroup` sections
- Includes housing details (bedrooms, bathrooms, rent period)
- Captures amenities (pets, furnished status, etc.)
- Preserves attribute hierarchy and grouping

### ✅ **Date Processing**
- Extracts posted/updated times from `datetime` attributes
- Normalizes availability dates with current year
- Handles various date formats and patterns
- Supports both explicit and inferred availability information

### ✅ **Text Cleaning**
- Removes script and style tags from HTML
- Strips QR code related text
- Normalizes whitespace
- Preserves essential content structure

## Environment Setup for Tests

The tests use mocked dependencies, so no real API keys are needed:

```javascript
// Environment variables (mocked in tests)
process.env.BRIGHTDATA_SCRAPING_BROWSER_URL = "wss://test-websocket-url";
```

## Real Environment Variables (for actual usage)

When running the scraper in production, ensure these are set:

```bash
# Required for Craigslist scraping
BRIGHTDATA_SCRAPING_BROWSER_URL=wss://your-brightdata-websocket-url
```

## Debugging Tests

### Verbose Output
```bash
npm test -- src/sources/craigslist/integration.test.ts --verbose
```

### Run Single Test
```bash
npm test -- src/sources/craigslist/integration.test.ts -t "should process the example Craigslist HTML correctly"
```

### Debug Mode
```bash
npm test -- src/sources/craigslist/integration.test.ts --inspect-brk
```

## Test Structure

```
backend/src/sources/craigslist/
├── scraper.ts              # Main scraper implementation
├── integration.test.ts     # Integration tests
├── index.ts               # Export file
└── README.md              # This file
```

## Extending Tests

To add new test cases:

1. **Add more HTML variations** in the mock content
2. **Test edge cases** like missing prices, no images, etc.
3. **Test error handling** with malformed HTML
4. **Add performance tests** for large listings

Example of adding a new test:

```typescript
it("should handle listings without prices", async () => {
  const mockHtmlWithoutPrice = `<!-- HTML without price span -->`;
  // ... mock setup
  const result = await scraper.getItemDetails(mockRawItem, "test-feed");
  expect(result.extractedPrice).toBeUndefined();
  expect(result.scrapedSuccessfully).toBe(true);
});
```

## Related Files

- `backend/src/sources/IScraper.ts` - Interface definitions
- `backend/src/sources/facebook/integration.test.ts` - Similar test pattern for Facebook
- `backend/package.json` - Test scripts configuration 