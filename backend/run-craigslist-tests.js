#!/usr/bin/env node
// backend/run-craigslist-tests.js
// Simple script to run Craigslist integration tests

import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('🚀 Running Craigslist Scraper Integration Tests...\n');

try {
  // Run only the Craigslist integration tests
  const result = execSync(
    'npm test -- src/sources/craigslist/integration.test.ts',
    {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: 'inherit'
    }
  );

  console.log('\n✅ Craigslist integration tests completed successfully!');
} catch (error) {
  console.error('\n❌ Craigslist integration tests failed:');
  console.error(error.message);
  process.exit(1);
} 