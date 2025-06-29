#!/usr/bin/env node

import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import dotenv from "dotenv";
import { RednoteApifyScraper } from "./scraper.js";
import { processListingService } from "../../services/processing/processing.service.js";
import RedNotePreprocessor from "./preprocessor.js";
import logger from "../../utils/logger.js";

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Test data directory
const TEST_DATA_DIR = join(__dirname, "../../../rednote-processed-output/rednote-html-output 18-01-20-045/test-2025-06-28T00-33-01-311Z");

// Sample HTML files to test
const TEST_FILES = [
  "https___www_xiaohongshu_com_explore_66482cb70000000016010ba4.html",
  "https___www_xiaohongshu_com_explore_6691e0b7000000000a0049ff.html",
  "https___www_xiaohongshu_com_explore_67cea08b000000002902f0bb.html"
];

interface TestResult {
  fileName: string;
  url: string;
  preprocessorResult: any;
  scrapedResult: any;
  normalizedResult: any;
  llmResult: any;
  error?: string;
}

async function testRedNoteLLMProcessing(): Promise<void> {
  console.log("🧪 Starting RedNote LLM Processing Test\n");
  
  // Check if test data directory exists
  if (!existsSync(TEST_DATA_DIR)) {
    console.error(`❌ Test data directory not found: ${TEST_DATA_DIR}`);
    return;
  }

  const scraper = new RednoteApifyScraper();
  const results: TestResult[] = [];

  for (let i = 0; i < TEST_FILES.length; i++) {
    const fileName = TEST_FILES[i];
    const filePath = join(TEST_DATA_DIR, fileName);
    
    console.log(`\n📄 Testing file ${i + 1}/${TEST_FILES.length}: ${fileName}`);
    console.log("=" + "=".repeat(80));

    const result: TestResult = {
      fileName,
      url: "", 
      preprocessorResult: null,
      scrapedResult: null,
      normalizedResult: null,
      llmResult: null
    };

    try {
      // Check if file exists
      if (!existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Read HTML content
      const htmlContent = readFileSync(filePath, 'utf-8');
      console.log(`✅ Loaded HTML file (${Math.round(htmlContent.length / 1024)}KB)`);

      // Step 1: Test Preprocessor (extract URL from actual content)
      console.log("\n🔄 Step 1: Testing RedNote Preprocessor...");
      
      // First, extract URL from filename as fallback
      const urlMatch = fileName.match(/https___www_xiaohongshu_com_explore_([a-f0-9_-]+)/);
      const postId = urlMatch ? urlMatch[1] : fileName.replace('.html', '');
      const fallbackUrl = `https://www.xiaohongshu.com/explore/${postId}`;
      
      // Process HTML and get the actual URL from preprocessed data
      const preprocessorResult = RedNotePreprocessor.processHTML(htmlContent, fallbackUrl);
      
      // Use URL from preprocessor if available, otherwise fall back to constructed URL
      const url = preprocessorResult?.url || fallbackUrl;
      result.url = url;
      result.preprocessorResult = preprocessorResult;
      
      if (preprocessorResult) {
        console.log("✅ Preprocessor extraction successful:");
        console.log(`   📝 Title: "${preprocessorResult.title}"`);
        console.log(`   📄 Description: "${preprocessorResult.description.substring(0, 100)}..."`);
        console.log(`   👤 Author: ${preprocessorResult.author || 'Unknown'}`);
        console.log(`   🖼️  Images: ${preprocessorResult.images.length} found`);
        console.log(`   🔗 URL: ${preprocessorResult.url}`);
        if (preprocessorResult.url !== fallbackUrl) {
          console.log(`   ✨ Using extracted URL (different from filename-based URL)`);
        }
      } else {
        console.log("⚠️  Preprocessor returned null (no content extracted)");
        console.log(`   🔗 Using fallback URL: ${url}`);
      }

      // Step 2: Test Full Scraper Pipeline (simulate getItemDetails)
      console.log("\n🔄 Step 2: Testing Scraper getItemDetails simulation...");
      
      // Create a mock RawItem similar to what getLatestItems would return
      const mockRawItem = {
        id: postId,
        url: url,
        title: preprocessorResult?.title || "RedNote Post",
        description: "",
        price: "",
        location: "",
        images: [],
        postTime: new Date().toISOString()
      };

      // Simulate what getItemDetails does but with our preprocessed data
      const detailedItem = {
        post_url: url,
        rawHtml: htmlContent,
        rawText: preprocessorResult ? [
          preprocessorResult.title,
          preprocessorResult.description,
          `Author: ${preprocessorResult.author || 'Unknown'}`,
          `URL: ${preprocessorResult.url}`,
          `Images: ${preprocessorResult.images.length} images`
        ].filter(Boolean).join('\n\n') : "",
        images: preprocessorResult?.images || [],
        jsonData: preprocessorResult ? {
          rednote_post_id: preprocessorResult.id,
          rednote_post_url: preprocessorResult.url,
          extracted_title: preprocessorResult.title,
          extracted_content: preprocessorResult.description,
          extracted_author: preprocessorResult.author,
          extracted_images: preprocessorResult.images,
          preprocessed_at: preprocessorResult.scrapedAt,
          scrape_timestamp: new Date().toISOString(),
          scrape_method: 'test_simulation'
        } : null,
        attributes: preprocessorResult ? [
          `Author: ${preprocessorResult.author}`,
          `Title: ${preprocessorResult.title}`,
          `Images: ${preprocessorResult.images.length}`
        ].filter(attr => !attr.includes('undefined') && !attr.includes('null')) : [],
        scrapedSuccessfully: !!preprocessorResult,
        extractedPostTime: new Date().toISOString(),
        extractedPostTimeText: `scraped: ${new Date().toLocaleString()}`
      };

      result.scrapedResult = detailedItem;
      console.log("✅ Scraper simulation successful:");
      console.log(`   📊 Raw text length: ${detailedItem.rawText.length} chars`);
      console.log(`   🖼️  Images: ${detailedItem.images.length} extracted`);
      console.log(`   📋 Attributes: ${detailedItem.attributes.length} found`);
      console.log(`   ✅ Scrape success: ${detailedItem.scrapedSuccessfully}`);

      // Step 3: Test Normalization
      console.log("\n🔄 Step 3: Testing Normalization...");
      const normalizedItem = await scraper.normalize(
        detailedItem,
        "test-feed-id",
        "test-user-id", 
        "Test City"
      );
      result.normalizedResult = normalizedItem;

      console.log("✅ Normalization successful:");
      console.log(`   🆔 ID: ${normalizedItem.id}`);
      console.log(`   📝 Title: "${normalizedItem.title}"`);
      console.log(`   📄 Description: "${normalizedItem.description.substring(0, 150)}..."`);
      console.log(`   🖼️  Images: ${normalizedItem.images.length} prepared`);
      console.log(`   📍 Location: ${normalizedItem.location}`);

      // Step 4: Test LLM Processing
      console.log("\n🔄 Step 4: Testing LLM Processing...");
      console.log("⏳ Sending to LLM for processing... (this may take 10-30 seconds)");
      
      const llmResult = await processListingService(normalizedItem, "Test City");
      
      // Handle both single listing and array results
      const processedListing = Array.isArray(llmResult) ? llmResult[0] : llmResult;
      result.llmResult = processedListing;

      if (processedListing) {
        console.log("✅ LLM Processing successful!");
        console.log(`   🆔 Casava ID: ${processedListing.casavaId}`);
        console.log(`   🏠 Is Sublease Listing: ${processedListing.isSubleaseListing ? '✅ YES' : '❌ NO'}`);
        console.log(`   📝 Final Title: "${processedListing.title}"`);
        console.log(`   📄 Final Description: "${processedListing.description.substring(0, 200)}..."`);
        console.log(`   💰 Price: $${processedListing.price}`);
        console.log(`   📍 Address: ${processedListing.address.street}, ${processedListing.address.city}, ${processedListing.address.state}`);
        console.log(`   🏠 Rooms: ${processedListing.rooms}, Bathrooms: ${processedListing.bathrooms}`);
        console.log(`   🎯 Amenities: [${processedListing.amenities.slice(0, 3).join(', ')}${processedListing.amenities.length > 3 ? '...' : ''}]`);
        console.log(`   🖼️  Final Images: ${processedListing.images.length} URLs`);
        console.log(`   🎯 Intent: ${processedListing.intent}`);
        console.log(`   📱 Source: ${processedListing.source}`);
        
        if (Array.isArray(llmResult) && llmResult.length > 1) {
          console.log(`   ℹ️  Note: LLM returned ${llmResult.length} listings, showing first one`);
        }
      } else {
        console.log("⚠️  LLM returned empty result");
      }

    } catch (error) {
      console.error(`❌ Error processing ${fileName}:`, error);
      result.error = error instanceof Error ? error.message : String(error);
    }

    results.push(result);
    
    // Add delay between tests to avoid overwhelming the LLM API
    if (i < TEST_FILES.length - 1) {
      console.log("\n⏸️  Waiting 3 seconds before next test...");
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }

  // Print Summary
  console.log("\n" + "=".repeat(90));
  console.log("📊 TEST SUMMARY");
  console.log("=".repeat(90));
  
  const successful = results.filter(r => !r.error && r.llmResult);
  const failed = results.filter(r => r.error || !r.llmResult);
        const subleaseListings = successful.filter(r => r.llmResult?.isSubleaseListing === true);
      const nonSubleasePosts = successful.filter(r => r.llmResult?.isSubleaseListing === false);

  console.log(`✅ Successful: ${successful.length}/${results.length}`);
  console.log(`❌ Failed: ${failed.length}/${results.length}`);
  console.log(`🏠 Identified as Sublease: ${subleaseListings.length}/${successful.length}`);
  console.log(`📝 Identified as Non-Sublease: ${nonSubleasePosts.length}/${successful.length}`);
  console.log(`ℹ️  Note: Non-housing posts can be filtered out in production`);

  if (successful.length > 0) {
    console.log("\n🎉 SUCCESSFUL RESULTS:");
    successful.forEach((result, index) => {
      console.log(`\n${index + 1}. ${result.fileName}`);
      console.log(`   🔗 URL: ${result.url}`);
      if (result.llmResult) {
        const listing = result.llmResult;
        console.log(`   🏠 Sublease Listing: ${listing.isSubleaseListing ? '✅ YES' : '❌ NO'}`);
        console.log(`   📝 Title: "${listing.title}"`);
        console.log(`   💰 Price: $${listing.price}`);
        console.log(`   📍 Location: ${listing.address.city}, ${listing.address.state}`);
        console.log(`   🏠 ${listing.rooms}BR/${listing.bathrooms}BA`);
      }
    });
  }

  if (failed.length > 0) {
    console.log("\n💥 FAILED RESULTS:");
    failed.forEach((result, index) => {
      console.log(`\n${index + 1}. ${result.fileName}`);
      console.log(`   ❌ Error: ${result.error || 'Unknown error'}`);
    });
  }

  console.log("\n🏁 Test completed!");
}

// Helper function to pretty print JSON
function prettyPrint(obj: any, maxDepth: number = 2): void {
  console.log(JSON.stringify(obj, null, 2));
}

// Run the test
if (import.meta.url === `file://${process.argv[1]}`) {
  testRedNoteLLMProcessing().catch(error => {
    console.error("💥 Test script failed:", error);
    process.exit(1);
  });
}

export { testRedNoteLLMProcessing }; 