#!/usr/bin/env tsx

import { RednoteApifyScraper } from "./scraper.js";
import { Source } from "@prisma/client";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

// Load environment variables
dotenv.config();

/**
 * Test script for Rednote Apify Scraper
 * Downloads HTML content from all scraped pages for examination
 * 
 * Usage:
 * npm run tsx backend/src/sources/rednote-apify/test-script.ts
 * 
 * Or with custom parameters:
 * npm run tsx backend/src/sources/rednote-apify/test-script.ts "北京租房,合租" 10
 * 
 * Output:
 * - Creates timestamped folder in rednote-html-output/
 * - Saves HTML files for each scraped post
 * - Saves metadata JSON files with extracted data
 * - Creates summary_report.json with overall statistics
 */

async function testRednoteApi() {
  console.log("🚀 Testing Rednote Apify Scraper\n");

  // Get command line arguments
  const args = process.argv.slice(2);
  const keywordsInput = args[0] || "租房,合租,住房";
  const maxItems = parseInt(args[1]) || 5;

  console.log(`📋 Parameters:`);
  console.log(`   Keywords: ${keywordsInput}`);
  console.log(`   Max Items: ${maxItems}\n`);

  // Create output directory for HTML files
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputDir = path.join(process.cwd(), 'rednote-html-output', `test-${timestamp}`);
  
  try {
    fs.mkdirSync(outputDir, { recursive: true });
    console.log(`📁 Created output directory: ${outputDir}\n`);
  } catch (error) {
    console.error(`❌ Failed to create output directory: ${error}`);
    process.exit(1);
  }

  // Check environment variables
  if (!process.env.APIFY_API_TOKEN) {
    console.error("❌ Error: APIFY_API_TOKEN environment variable is required");
    console.log("💡 Add this to your .env file:");
    console.log("   APIFY_API_TOKEN=apify_api_xxxxxxxxxxxxxxxxxxxxxxxxxx\n");
    process.exit(1);
  }

  if (!process.env.REDNOTE_APIFY_ACTOR_ID) {
    console.error("❌ Error: REDNOTE_APIFY_ACTOR_ID environment variable is required");
    console.log("💡 Add this to your .env file:");
    console.log("   REDNOTE_APIFY_ACTOR_ID=your-rednote-actor-id\n");
    process.exit(1);
  }

  console.log("✅ Environment variables found");
  console.log(`   Token: ${process.env.APIFY_API_TOKEN.substring(0, 20)}...`);
  console.log(`   Actor ID: ${process.env.REDNOTE_APIFY_ACTOR_ID}\n`);

  try {
    // Create scraper instance
    console.log("📡 Initializing Rednote Apify Scraper...");
    const scraper = new RednoteApifyScraper();

    // Create mock source with keywords
    const mockSource: Source = {
      id: "test-source-id",
      type: "rednote-apify",
      name: "Test Housing Search",
      url: `https://test.com?keywords=${encodeURIComponent(keywordsInput)}`,
      city: "Test City",
      groupId: null,
      maxPosts: maxItems,
      lastScrape: null,
      config: {}
    };

    console.log("🔍 Calling getLatestItems...");
    const startTime = Date.now();
    
    const rawItems = await scraper.getLatestItems(mockSource, maxItems);
    
    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log(`✅ Success! Retrieved ${rawItems.length} items in ${duration}ms\n`);

    // Print results
    console.log("📊 RESULTS:\n");
    console.log("=" .repeat(80));

    rawItems.forEach((item, index) => {
      console.log(`\n🏠 Item ${index + 1}:`);
      console.log(`   ID: ${item.id}`);
      console.log(`   Title: ${item.title}`);
      console.log(`   URL: ${item.url}`);
      console.log(`   Location: ${item.location}`);
      console.log(`   Post Time: ${item.postTime}`);
      console.log(`   Images: ${item.images?.length || 0} images`);
      
      if (item.images && item.images.length > 0) {
        console.log(`   First Image: ${item.images[0]}`);
      }
    });

    console.log("\n" + "=" .repeat(80));

    // Test getItemDetails for ALL items and save HTML
    console.log(`\n🔍 Testing getItemDetails for ALL ${rawItems.length} items and saving HTML...\n`);
    
    const detailResults = [];
    let successCount = 0;
    let failureCount = 0;

    for (let i = 0; i < rawItems.length; i++) {
      const rawItem = rawItems[i];
      console.log(`📄 Processing item ${i + 1}/${rawItems.length}: ${rawItem.title}`);
      
      const detailStartTime = Date.now();
      const detailedItem = await scraper.getItemDetails(rawItem, "test-feed-id");
      const detailEndTime = Date.now();
      const detailDuration = detailEndTime - detailStartTime;

      // Save HTML content to file
      const postId = rawItem.id.replace(/[^a-zA-Z0-9]/g, '_') || `post_${i + 1}`;
      const htmlFileName = `${postId}.html`;
      const htmlFilePath = path.join(outputDir, htmlFileName);
      const metadataFileName = `${postId}_metadata.json`;
      const metadataFilePath = path.join(outputDir, metadataFileName);

      try {
        // Save HTML content
        if (detailedItem.rawHtml) {
          fs.writeFileSync(htmlFilePath, detailedItem.rawHtml, 'utf-8');
          console.log(`   💾 Saved HTML: ${htmlFileName} (${detailedItem.rawHtml.length} bytes)`);
        } else {
          console.log(`   ⚠️  No HTML content for this item`);
        }

        // Save metadata as JSON
        const metadata = {
          url: rawItem.url,
          title: rawItem.title,
          scrapedAt: new Date().toISOString(),
          scrapingDuration: detailDuration,
          scrapedSuccessfully: detailedItem.scrapedSuccessfully,
          htmlSize: detailedItem.rawHtml?.length || 0,
          textSize: detailedItem.rawText?.length || 0,
          imageCount: detailedItem.images?.length || 0,
          attributeCount: detailedItem.attributes?.length || 0,
          extractedData: {
            title: detailedItem.jsonData?.extracted_title,
            content: detailedItem.jsonData?.extracted_content?.substring(0, 200) + '...',
            author: detailedItem.jsonData?.extracted_author,
            likes: detailedItem.jsonData?.extracted_likes,
          },
          images: detailedItem.images,
          attributes: detailedItem.attributes,
        };

        fs.writeFileSync(metadataFilePath, JSON.stringify(metadata, null, 2), 'utf-8');
        console.log(`   📋 Saved metadata: ${metadataFileName}`);

        if (detailedItem.scrapedSuccessfully) {
          successCount++;
          console.log(`   ✅ Success in ${detailDuration}ms`);
        } else {
          failureCount++;
          console.log(`   ❌ Failed in ${detailDuration}ms`);
        }

        detailResults.push({
          item: rawItem,
          result: detailedItem,
          duration: detailDuration,
          htmlFile: htmlFileName,
          metadataFile: metadataFileName,
        });

      } catch (saveError) {
        console.log(`   ❌ Error saving files: ${saveError}`);
        failureCount++;
      }

      console.log(`   📊 Text: ${detailedItem.rawText?.length || 0} chars, Images: ${detailedItem.images?.length || 0}, Attributes: ${detailedItem.attributes?.length || 0}\n`);
    }

    // Create summary report
    const summaryReport = {
      testTimestamp: new Date().toISOString(),
      keywords: keywordsInput,
      totalItems: rawItems.length,
      successCount,
      failureCount,
      successRate: `${((successCount / rawItems.length) * 100).toFixed(1)}%`,
      results: detailResults.map(r => ({
        url: r.item.url,
        title: r.item.title,
        success: r.result.scrapedSuccessfully,
        duration: r.duration,
        htmlSize: r.result.rawHtml?.length || 0,
        textSize: r.result.rawText?.length || 0,
        imageCount: r.result.images?.length || 0,
        htmlFile: r.htmlFile,
        metadataFile: r.metadataFile,
      }))
    };

    const summaryPath = path.join(outputDir, 'summary_report.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summaryReport, null, 2), 'utf-8');

    console.log(`📊 SCRAPING SUMMARY:`);
    console.log(`   Total Items: ${rawItems.length}`);
    console.log(`   Successful: ${successCount}`);
    console.log(`   Failed: ${failureCount}`);
    console.log(`   Success Rate: ${((successCount / rawItems.length) * 100).toFixed(1)}%`);
    console.log(`   Output Directory: ${outputDir}`);
    console.log(`   Summary Report: summary_report.json`);
    
    // Validate that we got meaningful HTML content
    const htmlFiles = detailResults.filter(r => r.result.rawHtml && r.result.rawHtml.length > 1000);
    if (htmlFiles.length > 0) {
      console.log(`   ✅ ${htmlFiles.length} files contain substantial HTML content (>1KB)`);
    } else {
      console.log(`   ⚠️  Warning: No files contain substantial HTML content - check for access issues`);
    }
    console.log();

    // Test normalize method on first successful item
    const firstSuccessfulResult = detailResults.find(r => r.result.scrapedSuccessfully);
    if (firstSuccessfulResult) {
      console.log(`🔄 Testing normalize method on first successful item...`);
      const normalizedItem = await scraper.normalize(
        firstSuccessfulResult.result,
        "test-feed-id",
        "test-user-id",
        "Test City"
      );

      console.log(`✅ Normalize completed`);
      console.log(`\n📋 Normalized Item Info:`);
      console.log(`   ID: ${normalizedItem.id}`);
      console.log(`   Title: ${normalizedItem.title}`);
      console.log(`   Description: ${normalizedItem.description?.substring(0, 100)}...`);
      console.log(`   Location: ${normalizedItem.location}`);
      console.log(`   Feed ID: ${normalizedItem.feedIdForProcessing}`);
      console.log(`   User ID: ${normalizedItem.userIdForProcessing}`);
    }

    console.log(`\n🎉 Test completed successfully!`);
    console.log(`💡 Total items retrieved: ${rawItems.length}`);
    console.log(`✅ Successful scrapes: ${successCount}`);
    console.log(`❌ Failed scrapes: ${failureCount}`);
    console.log(`⏱️  Total time: ${duration}ms`);
    console.log(`📁 All HTML files saved to: ${outputDir}`);
    
    // List all saved files
    console.log(`\n📄 Saved Files:`);
    try {
      const files = fs.readdirSync(outputDir);
      files.forEach(file => {
        const filePath = path.join(outputDir, file);
        const stats = fs.statSync(filePath);
        console.log(`   ${file} (${(stats.size / 1024).toFixed(1)} KB)`);
      });
    } catch (e) {
      console.log(`   Error listing files: ${e}`);
    }

  } catch (error) {
    console.error("\n❌ Error occurred during testing:");
    console.error(error);
    
    if (error instanceof Error) {
      console.log(`\n🔍 Error details:`);
      console.log(`   Message: ${error.message}`);
      console.log(`   Stack: ${error.stack?.split('\n')[1]?.trim()}`);
    }
    
    console.log(`\n💡 Troubleshooting tips:`);
    console.log(`   1. Verify your APIFY_API_TOKEN is correct`);
    console.log(`   2. Check that REDNOTE_APIFY_ACTOR_ID exists and is accessible`);
    console.log(`   3. Ensure you have sufficient Apify credits`);
    console.log(`   4. Try different keywords or reduce maxItems`);
    
    process.exit(1);
  }
}

// Run the test directly (this is a dedicated test script)
testRednoteApi().catch(console.error);

export { testRednoteApi }; 