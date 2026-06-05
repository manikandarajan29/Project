#!/usr/bin/env node
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

// Load .env.local
const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env.local') });

// Verify DATABASE_URL is set
if (!process.env.DATABASE_URL) {
  console.error('❌ ERROR: DATABASE_URL not set!');
  console.error('');
  console.error('Solution: Check artifacts/api-server/.env.local');
  console.error('');
  console.error('Expected format:');
  console.error('DATABASE_URL=postgresql://user:password@host:port/database');
  process.exit(1);
}

console.log('✅ DATABASE_URL loaded from .env.local');
console.log(`   Host: ${process.env.DATABASE_URL.split('@')[1]?.split(':')[0] || 'N/A'}\n`);

// Import and run the app
import('./dist/index.mjs').catch((err) => {
  console.error('Failed to start app:', err);
  process.exit(1);
});
