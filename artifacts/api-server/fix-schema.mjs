#!/usr/bin/env node
/**
 * Fix Database Schema
 * Drops existing incompatible tables and recreates them with the correct schema
 */

import postgres from 'postgres';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;
const sql = postgres(DATABASE_URL);

try {
  console.log('🚀 Fixing database schema...\n');

  console.log('⚠️  This will DROP existing tables and recreate them!');
  console.log('⏳ Starting in 2 seconds...\n');
  
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Drop existing tables that conflict
  console.log('🗑️  Dropping old tables...');
  await sql`DROP TABLE IF EXISTS public.security_alerts CASCADE`;
  await sql`DROP TABLE IF EXISTS public.telemetry_logs CASCADE`;
  await sql`DROP TABLE IF EXISTS public.flight_sessions CASCADE`;
  await sql`DROP TABLE IF EXISTS public.drones CASCADE`;
  await sql`DROP TABLE IF EXISTS public.hijack_attempts CASCADE`;
  await sql`DROP TABLE IF EXISTS public.telemetry CASCADE`;
  await sql`DROP TABLE IF EXISTS public.fleet_status CASCADE`;
  await sql`DROP TABLE IF EXISTS public.geofences CASCADE`;
  await sql`DROP TABLE IF EXISTS public.recent_threats CASCADE`;
  await sql`DROP TABLE IF EXISTS public.audit_logs CASCADE`;
  
  console.log('✅ Old tables dropped\n');

  // Read and execute the migration
  const migrationPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
  const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

  console.log('📝 Applying migration: 001_initial_schema.sql');
  await sql.unsafe(migrationSQL);

  console.log('✅ Migration completed successfully!\n');
  console.log('📋 Tables created:');
  console.log('   - drones');
  console.log('   - flight_sessions');
  console.log('   - telemetry_logs');
  console.log('   - security_alerts\n');

  console.log('🎉 Database schema is now correct!');

} catch (error) {
  console.error('❌ Migration failed:', error.message);
  console.error(error);
  process.exit(1);
} finally {
  await sql.end();
}
