#!/usr/bin/env ts-node

import { join, dirname } from 'path';
import { existsSync, writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import RedNotePreprocessor, { RedNotePost } from './preprocessor.js';

// ES module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Test the preprocessor with the existing HTML files
async function testRedNotePreprocessor() {
  console.log('🚀 Testing RedNote HTML Preprocessor...\n');

  // Path to the HTML output directory
  const htmlOutputDir = join(__dirname, '../../../rednote-html-output/test-2025-06-28T00-33-01-311Z');
  
  if (!existsSync(htmlOutputDir)) {
    console.error(`❌ HTML output directory not found: ${htmlOutputDir}`);
    console.log('Please ensure the rednote-html-output directory exists with HTML files.');
    return;
  }

  try {
    // Process all HTML files in the directory
    console.log(`📂 Processing HTML files from: ${htmlOutputDir}\n`);
    const posts = RedNotePreprocessor.processDirectory(htmlOutputDir);
    
    console.log(`✅ Successfully processed ${posts.length} posts\n`);

    // Save processed data to files
    const outputDir = join(__dirname, '../../../rednote-processed-output');
    try {
      // Create output directory if it doesn't exist
      if (!existsSync(outputDir)) {
        console.log(`📁 Creating output directory: ${outputDir}`);
        mkdirSync(outputDir, { recursive: true });
      }

      // Save all posts
      const allPostsFile = join(outputDir, 'all-posts.json');
      writeFileSync(allPostsFile, JSON.stringify(posts, null, 2));
      console.log(`💾 Saved all posts to: ${allPostsFile}`);

      // Filter and save housing posts
      const housingPosts = RedNotePreprocessor.filterHousingPosts(posts);
      const housingPostsFile = join(outputDir, 'housing-posts.json');
      writeFileSync(housingPostsFile, JSON.stringify(housingPosts, null, 2));
      console.log(`🏠 Saved housing posts to: ${housingPostsFile}`);

      // Create sublease listings format
      const listings = createSubleaseListings(housingPosts);
      const listingsFile = join(outputDir, 'sublease-listings.json');
      writeFileSync(listingsFile, JSON.stringify(listings, null, 2));
      console.log(`📋 Saved sublease listings to: ${listingsFile}\n`);

    } catch (error) {
      console.error('❌ Error saving files:', error);
    }

    // Display summary of all posts
    posts.forEach((post: RedNotePost, index: number) => {
      console.log(`📝 Post ${index + 1}:`);
      console.log(`   ID: ${post.id}`);
      console.log(`   Title: ${post.title}`);
      console.log(`   Author: ${post.author || 'Unknown'}`);
      console.log(`   Description length: ${post.description.length} characters`);
      console.log(`   Images: ${post.images.length} found`);
      console.log(`   URL: ${post.url}`);
      console.log(`   Scraped: ${post.scrapedAt}`);
      console.log('');
    });

    // Display housing-related posts (already filtered above)
    console.log('🏠 Displaying housing-related posts...\n');
    const housingPosts = RedNotePreprocessor.filterHousingPosts(posts);
    
    console.log(`🏘️  Found ${housingPosts.length} housing-related posts:\n`);

    housingPosts.forEach((post: RedNotePost, index: number) => {
      console.log(`🏠 Housing Post ${index + 1}:`);
      console.log(`   Title: ${post.title}`);
      console.log(`   Author: ${post.author || 'Unknown'}`);
      console.log(`   Description Preview: ${post.description.substring(0, 200)}${post.description.length > 200 ? '...' : ''}`);
      console.log(`   Images: ${post.images.length} found`);
      console.log(`   URL: ${post.url}`);
      console.log('');
    });

    // Display detailed content for one housing post
    if (housingPosts.length > 0) {
      console.log('📋 Detailed view of first housing post:\n');
      const firstPost = housingPosts[0];
      
      console.log(`Title: ${firstPost.title}`);
      console.log(`Author: ${firstPost.author}`);
      console.log(`\nFull Description:\n${firstPost.description}`);
      console.log(`\nImages (${firstPost.images.length}):`);
      firstPost.images.forEach((img: string, i: number) => {
        console.log(`  ${i + 1}. ${img}`);
      });
      console.log('');
    }

    // Test individual file processing
    console.log('🔍 Testing individual file processing...\n');
    const testFileName = 'https___www_xiaohongshu_com_explore_685642e4000000001002433c.html';
    const individualPost = RedNotePreprocessor.processHTMLFile(htmlOutputDir, testFileName);
    
    if (individualPost) {
      console.log('✅ Individual file processing successful:');
      console.log(`   Title: ${individualPost.title}`);
      console.log(`   Description length: ${individualPost.description.length}`);
      console.log(`   Images count: ${individualPost.images.length}`);
    } else {
      console.log('❌ Individual file processing failed');
    }

    // Generate summary statistics
    console.log('\n📊 Summary Statistics:');
    console.log(`   Total posts processed: ${posts.length}`);
    console.log(`   Housing-related posts: ${housingPosts.length}`);
    console.log(`   Posts with titles: ${posts.filter((p: RedNotePost) => p.title).length}`);
    console.log(`   Posts with descriptions: ${posts.filter((p: RedNotePost) => p.description).length}`);
    console.log(`   Posts with images: ${posts.filter((p: RedNotePost) => p.images.length > 0).length}`);
    console.log(`   Posts with authors: ${posts.filter((p: RedNotePost) => p.author).length}`);
    
    const totalImages = posts.reduce((sum, post) => sum + post.images.length, 0);
    console.log(`   Total images found: ${totalImages}`);
    
    const avgImagesPerPost = posts.length > 0 ? (totalImages / posts.length).toFixed(1) : 0;
    console.log(`   Average images per post: ${avgImagesPerPost}`);

  } catch (error) {
    console.error('❌ Error during processing:', error);
  }
}

// Example of how to integrate with a listing creation function
function createSubleaseListings(posts: RedNotePost[]) {
  console.log('\n🏗️  Creating sublease listings from posts...\n');
  
  const listings = posts.map(post => ({
    title: post.title,
    description: post.description,
    images: post.images,
    source: 'rednote',
    sourceId: post.id,
    sourceUrl: post.url,
    author: post.author,
    scrapedAt: post.scrapedAt,
    // Additional fields that might be extracted or inferred
    location: extractLocation(post.description),
    price: extractPrice(post.description),
    bedrooms: extractBedrooms(post.description),
    bathrooms: extractBathrooms(post.description),
  }));

  return listings;
}

// Helper functions to extract specific information
function extractLocation(description: string): string | null {
  // Look for location patterns
  const locationPatterns = [
    /地点：([^\\n]+)/,
    /📍([^\\n]+)/,
    /位置：([^\\n]+)/,
    /地址：([^\\n]+)/,
  ];

  for (const pattern of locationPatterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

function extractPrice(description: string): string | null {
  // Look for price patterns
  const pricePatterns = [
    /租金：?[\$¥]?(\d+)/,
    /月租：?[\$¥]?(\d+)/,
    /[\$¥](\d+)\/月/,
    /(\d+)\/month/i,
  ];

  for (const pattern of pricePatterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

function extractBedrooms(description: string): number | null {
  const bedroomPatterns = [
    /(\d+)b\d+b/i, // e.g., "2b1.5b"
    /(\d+)\s*bedroom/i,
    /(\d+)\s*bed/i,
    /(\d+)室/,
  ];

  for (const pattern of bedroomPatterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return parseInt(match[1]);
    }
  }

  return null;
}

function extractBathrooms(description: string): number | null {
  const bathroomPatterns = [
    /\d+b(\d+(?:\.\d+)?)b/i, // e.g., "2b1.5b"
    /(\d+(?:\.\d+)?)\s*bathroom/i,
    /(\d+(?:\.\d+)?)\s*bath/i,
    /(\d+(?:\.\d+)?)卫/,
  ];

  for (const pattern of bathroomPatterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return parseFloat(match[1]);
    }
  }

  return null;
}

// Run the test when script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testRedNotePreprocessor().catch(console.error);
}

export { testRedNotePreprocessor, createSubleaseListings }; 