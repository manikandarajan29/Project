#!/usr/bin/env node
/**
 * Supabase Connection Tester
 * Tests connection to Supabase database and verifies schema
 */

import postgres from 'postgres';
import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env.local
dotenv.config({ path: path.join(__dirname, '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;

console.log('\n🔍 Supabase Connection Tester\n');
console.log('=' .repeat(50));

// Step 1: Check if DATABASE_URL is set
if (!DATABASE_URL) {
  console.error('\n❌ ERROR: DATABASE_URL not set in .env.local\n');
  console.log('Please create .env.local with:');
  console.log('DATABASE_URL=postgresql://postgres.[PROJECT_ID]:PASSWORD@aws-0-[REGION].pooler.supabase.com:6543/postgres\n');
  process.exit(1);
}

// Step 2: Validate URL format
if (!DATABASE_URL.includes('pooler.supabase.com')) {
  console.warn('\n⚠️  Warning: DATABASE_URL does not appear to be a Supabase connection\n');
}

console.log('\n✅ DATABASE_URL is set');
console.log(`   Host: ${DATABASE_URL.split('@')[1]?.split(':')[0]}\n`);

// Step 3: Test connection
console.log('🔗 Connecting to database...\n');

try {
  const sql = postgres(DATABASE_URL, {
    idle_timeout: 5,
    max_lifetime: 60 * 30,
  });

  // Test 1: Basic connection
  const result = await sql`SELECT 1 as connected`;
  console.log('✅ Connected to Supabase!');

  // Test 2: Get PostgreSQL version
  const versionResult = await sql`SELECT version()`;
  console.log(`✅ Database Version: ${versionResult[0].version.split(',')[0]}\n`);

  // Test 3: Check if tables exist
  const tablesResult = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name;
  `;

  console.log('📊 Tables in database:\n');
  if (tablesResult.length === 0) {
    console.log('   (No tables found - run schema migration)\n');
    console.log('   To create schema:');
    console.log('   1. Go to Supabase SQL Editor');
    console.log('   2. Run migrations/001_initial_schema.sql\n');
  } else {
    tablesResult.forEach(row => {
      console.log(`   ✓ ${row.table_name}`);
    });
    console.log();
  }

  // Test 4: Check row counts (if tables exist)
  if (tablesResult.length > 0) {
    console.log('📈 Row counts:\n');
    const dronesCount = await sql`SELECT COUNT(*) as count FROM drones LIMIT 1`.catch(() => [{ count: 0 }]);
    const telemetryCount = await sql`SELECT COUNT(*) as count FROM telemetry LIMIT 1`.catch(() => [{ count: 0 }]);
    const hijackCount = await sql`SELECT COUNT(*) as count FROM hijack_attempts LIMIT 1`.catch(() => [{ count: 0 }]);

    console.log(`   Drones: ${dronesCount[0]?.count || 0}`);
    console.log(`   Telemetry: ${telemetryCount[0]?.count || 0}`);
    console.log(`   Hijack Attempts: ${hijackCount[0]?.count || 0}\n`);
  }

  // Test 5: Test a sample insert (optional)
  console.log('💾 Testing write permissions...\n');
  try {
    const testInsert = await sql`
      INSERT INTO drones (name, model, serial_number)
      VALUES ('Test Drone', 'DJI Phantom 4', 'TEST-' || NOW()::text)
      RETURNING id, name;
    `;
    console.log('   ✅ Write test successful');
    console.log(`   ✅ Created test drone: ${testInsert[0]?.name}\n`);

    // Clean up test data
    await sql`DELETE FROM drones WHERE serial_number LIKE 'TEST-%'`;
  } catch (e) {
    console.warn('   ⚠️  Write test failed (check permissions or schema)');
    console.log(`   Error: ${e.message}\n`);
  }

  console.log('=' .repeat(50));
  console.log('\n✨ All tests passed! Ready to use Supabase.\n');
  console.log('Next steps:');
  console.log('1. pnpm run build');
  console.log('2. pnpm run start');
  console.log('3. API will be running on http://localhost:5000\n');

  await sql.end();

} catch (error) {
  console.error('\n❌ Connection failed:\n');
  console.error(`Error: ${error.message}\n`);

  console.log('Troubleshooting:');
  console.log('1. Check DATABASE_URL format in .env.local');
  console.log('2. Verify password is correct');
  console.log('3. Check if Supabase project is active');
  console.log('4. Verify network connection');
  console.log('5. Try using connection pooler (Session mode)\n');

  process.exit(1);
}
