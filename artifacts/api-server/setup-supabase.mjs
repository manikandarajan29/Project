#!/usr/bin/env node
/**
 * Supabase Setup Helper Script
 *
 * This script helps you configure Supabase connection and test it.
 * Usage: node setup-supabase.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('\n🚀 Aerotrust Supabase Setup Helper\n');

// Step 1: Check if .env.local exists
const envPath = path.join(__dirname, '.env.local');
const envLocalExists = fs.existsSync(envPath);

if (!envLocalExists) {
  console.log('📝 Creating .env.local template...\n');

  const template = `# Supabase Connection
# Get these values from: https://app.supabase.com -> Settings -> Database -> Connection String
# Copy connection string from "Connection pooling" (Session mode)

DATABASE_URL=postgresql://postgres.[PROJECT_ID]:YOUR_PASSWORD@aws-0-[REGION].pooler.supabase.com:6543/postgres

# Replace values above:
# [PROJECT_ID] - Your Supabase project ID
# YOUR_PASSWORD - Your database password
# [REGION] - Your region (e.g., us-east-1)

# Server Configuration
PORT=5000
NODE_ENV=development
LOG_LEVEL=info
`;

  fs.writeFileSync(envPath, template);
  console.log(`✅ Created: ${envPath}\n`);
  console.log('📋 Please update the file with your Supabase connection details:\n');
  console.log('1. Visit: https://app.supabase.com');
  console.log('2. Go to Settings → Database → Connection string');
  console.log('3. Copy connection string from "Connection pooling"');
  console.log('4. Update DATABASE_URL in .env.local\n');
} else {
  console.log('✅ .env.local already exists\n');

  const content = fs.readFileSync(envPath, 'utf-8');

  if (content.includes('PROJECT_ID') || !content.includes('pooler.supabase.com')) {
    console.log('⚠️  .env.local needs to be updated with real Supabase connection\n');
    console.log('Current content:\n');
    console.log(content);
    console.log('\n📋 Update steps:');
    console.log('1. Visit: https://app.supabase.com');
    console.log('2. Go to Settings → Database → Connection string');
    console.log('3. Copy connection string from "Connection pooling"');
    console.log('4. Replace DATABASE_URL in .env.local\n');
  } else {
    console.log('✅ DATABASE_URL looks configured\n');
  }
}

// Step 2: Test if we can parse the connection string
console.log('🔍 Connection String Check:\n');

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.log('⚠️  DATABASE_URL not set\n');
  console.log('Run: node setup-supabase.mjs (after updating .env.local)\n');
} else if (dbUrl.includes('PROJECT_ID') || dbUrl.includes('YOUR_PASSWORD')) {
  console.log('⚠️  DATABASE_URL still has placeholders\n');
  console.log('Edit .env.local and replace:');
  console.log('  - [PROJECT_ID] with your actual project ID');
  console.log('  - YOUR_PASSWORD with your actual password\n');
} else if (dbUrl.includes('pooler.supabase.com')) {
  console.log('✅ DATABASE_URL looks valid (Supabase pooler)');
  console.log(`   Host: ${dbUrl.split('@')[1]?.split(':')[0] || 'N/A'}\n`);
} else {
  console.log('✅ DATABASE_URL configured\n');
}

// Step 3: Next steps
console.log('📝 Next Steps:\n');
console.log('1. Update .env.local with your Supabase connection string');
console.log('2. Create database schema (see SUPABASE_SETUP.md)');
console.log('3. Run: pnpm run build');
console.log('4. Run: pnpm run start\n');

console.log('📚 For detailed instructions, see: SUPABASE_SETUP.md\n');
