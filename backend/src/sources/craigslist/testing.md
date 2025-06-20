# Craigslist Scraper Testing Guide

## 📋 Test Commands Summary

| Command | Description |
|---------|-------------|
| `npm test src/sources/craigslist/integration.test.ts` | Integration tests only (4 tests) |
| `npm test src/sources/craigslist/` | All Craigslist tests (4 tests) |
| `npm test` | All project tests (includes Craigslist, Facebook, etc.) |
| `./run-craigslist-tests.js` | Run tests using the custom test runner script |

## 🔍 What the Integration Tests Cover

### Craigslist Integration Tests (4 tests):

1. ✅ **HTML Processing Test** - Tests complete Craigslist HTML page processing
   - Price extraction from title (`$3,249`)
   - Image extraction from `imgList` JavaScript variable
   - Attribute extraction (bedrooms, bathrooms, amenities)
   - Time extraction (posted/updated times)
   - Availability date normalization with current year
   - JSON-LD structured data parsing
   - Text cleaning (removes QR codes, scripts)

2. ✅ **Data Normalization Test** - Tests `DetailedItem` → `StandardizedListingInput` conversion
   - Proper field mapping and data structure
   - Price usage from extracted data
   - Metadata preservation for LLM processing

3. ✅ **Date Normalization Test** - Tests `normalizeDateWithCurrentYear` function
   - Handles "March 15" → "March 15 2025"
   - Preserves dates with existing years
   - Supports MM/DD, MM-DD, month name formats

4. ✅ **Price Extraction Test** - Tests various price HTML structures
   - `<span class="price">$1,500</span>`
   - `<h1 class="postingtitle"><span class="price">$2,000</span></h1>`
   - `<div class="price">$950/month</div>`

## 🧪 Test Data

The integration tests use **real Craigslist HTML** based on our test case:
- **Post ID**: 7859502617
- **Price**: $3,249 (extracted from title)
- **Location**: Brooklyn, NY
- **Attributes**: 1BR/1Ba, furnished, pets OK, etc.
- **Images**: 2 high-quality images from `imgList`
- **Availability**: "March 1st, 2025" (with year normalization)

## 🚀 Key Integration Test Features

### Run specific test by name
```bash
npm test src/sources/craigslist/integration.test.ts -t "should process the example Craigslist HTML correctly"
```

### Run tests in watch mode (re-runs on file changes)
```bash
npm test src/sources/craigslist/integration.test.ts --watch
```

### Run tests with verbose output
```bash
npm test src/sources/craigslist/integration.test.ts --verbose
```

### Run tests with coverage
```bash
npm test src/sources/craigslist/integration.test.ts --coverage
```

### Debug mode
```bash
npm test src/sources/craigslist/integration.test.ts --inspect-brk
```

## ✅ Key Features Tested

### **Price Extraction**
- Extracts price from `<span class="price">$3,249</span>` in title
- Adds price to attributes list for comprehensive extraction
- Uses extracted price in normalized output

### **Image Processing**
- Prioritizes images from `imgList` JavaScript variable (highest quality)
- Falls back to thumbnail links and generic img tags
- Deduplicates images based on base image ID
- Sorts by quality score (resolution + source context)

### **Attribute Extraction**
- Extracts from `.attrgroup` sections
- Includes housing details (bedrooms, bathrooms, rent period)
- Captures amenities (pets, furnished status, etc.)
- Preserves attribute hierarchy and grouping

### **Date Processing**
- Extracts posted/updated times from `datetime` attributes
- Normalizes availability dates with current year
- Handles various date formats and patterns
- Supports both explicit and inferred availability information

### **Text Cleaning**
- Removes script and style tags from HTML
- Strips QR code related text
- Normalizes whitespace
- Preserves essential content structure

## 🔧 Environment Setup

### For Testing (Mocked)
```javascript
// Environment variables (mocked in tests)
process.env.BRIGHTDATA_SCRAPING_BROWSER_URL = "wss://test-websocket-url";
```

### For Production
```bash
# Required for Craigslist scraping
BRIGHTDATA_SCRAPING_BROWSER_URL=wss://your-brightdata-websocket-url
```

## 📁 Test Structure

```
backend/src/sources/craigslist/
├── scraper.ts              # Main scraper implementation
├── integration.test.ts     # Integration tests (4 tests)
├── index.ts               # Export file
├── README.md              # Detailed documentation
└── testing.md             # This file
```

## 🛠️ Extending Tests

To add new test cases:

1. **Add more HTML variations** in the mock content
2. **Test edge cases** like missing prices, no images, etc.
3. **Test error handling** with malformed HTML
4. **Add performance tests** for large listings

### Example: Adding a new test
```typescript
it("should handle listings without prices", async () => {
  const mockHtmlWithoutPrice = `<!-- HTML without price span -->`;
  // ... mock setup
  const result = await scraper.getItemDetails(mockRawItem, "test-feed");
  expect(result.extractedPrice).toBeUndefined();
  expect(result.scrapedSuccessfully).toBe(true);
});
```

## 🔗 Related Files

- `backend/src/sources/IScraper.ts` - Interface definitions
- `backend/src/sources/facebook/integration.test.ts` - Similar test pattern for Facebook
- `backend/package.json` - Test scripts configuration
- `backend/run-craigslist-tests.js` - Custom test runner script

## ⚠️ Important Note

**This project uses `npm`, not `yarn`!** 

❌ **Wrong (yarn commands):**
```bash
yarn test src/sources/craigslist/integration.test.ts
```

✅ **Correct (npm commands):**
```bash
npm test src/sources/craigslist/integration.test.ts
```

---

The integration tests validate that your Craigslist HTML processing (with price extraction, image prioritization, and date normalization) works perfectly end-to-end! 