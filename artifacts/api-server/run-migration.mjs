#!/usr/bin/env node
/**
 * Database Migration Runner
 * Applies the initial schema to the Supabase database
 */

import postgres from 'postgres';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load environment variables
config({ path: path.join(__dirname, '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL not found in .env.local');
  process.exit(1);
}

console.log('🚀 Running database migration...\n');
console.log('📊 Database:', DATABASE_URL.split('@')[1]?.split(':')[0] || 'N/A');

const sql = postgres(DATABASE_URL);

try {
  // Read the migration file
  const migrationPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
  const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

  console.log('📝 Applying migration: 001_initial_schema.sql');

  // Execute the migration
  await sql.unsafe(migrationSQL);

  console.log('✅ Migration completed successfully!\n');
  console.log('📋 Tables created:');
  console.log('   - drones');
  console.log('   - flight_sessions');
  console.log('   - telemetry_logs');
  console.log('   - security_alerts\n');

} catch (error) {
  console.error('❌ Migration failed:', error.message);
  process.exit(1);
} finally {
  await sql.end();
}
