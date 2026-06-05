#!/usr/bin/env node
/**
 * Check Database Schema
 * Shows current table structure
 */

import postgres from 'postgres';
import { config } from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;
const sql = postgres(DATABASE_URL);

try {
  console.log('🔍 Checking database schema...\n');

  // Check if tables exist
  const tables = await sql`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;

  console.log('📋 Existing tables:');
  tables.forEach(t => console.log(`   - ${t.table_name}`));
  console.log();

  // Check drones table structure if it exists
  if (tables.some(t => t.table_name === 'drones')) {
    const columns = await sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'drones'
      ORDER BY ordinal_position
    `;

    console.log('📊 Drones table columns:');
    columns.forEach(c => {
      console.log(`   - ${c.column_name} (${c.data_type}) ${c.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
  }

} catch (error) {
  console.error('❌ Error:', error.message);
} finally {
  await sql.end();
}
