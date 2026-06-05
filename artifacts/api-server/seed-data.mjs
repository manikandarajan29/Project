#!/usr/bin/env node
/**
 * Seed Database with Sample Data
 * Loads initial drones, flight sessions, and security alerts
 */

import postgres from 'postgres';
import { config } from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env.local') });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL not found in .env.local');
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

try {
  console.log('🌱 Seeding database with sample data...\n');

  // Insert sample drones
  console.log('📦 Creating drones...');
  
  const drones = await sql`
    INSERT INTO public.drones (hardware_tpm_id, model_type, assigned_operator_id, registration_status)
    VALUES 
      ('TPM-HAWK-001', 'Surveillance Hawk X1', 'OP-2024-001', 'ACTIVE'),
      ('TPM-FALCON-002', 'Falcon Recon Pro', 'OP-2024-002', 'ACTIVE'),
      ('TPM-EAGLE-003', 'Eagle Vision 3000', 'OP-2024-003', 'ACTIVE'),
      ('TPM-OSPREY-004', 'Osprey Tactical', 'OP-2024-004', 'ACTIVE'),
      ('TPM-RAVEN-005', 'Raven Stealth', 'OP-2024-005', 'MAINTENANCE'),
      ('TPM-CONDOR-006', 'Condor Heavy Lifter', 'OP-2024-006', 'ACTIVE'),
      ('TPM-SWIFT-007', 'Swift Scout Mini', 'OP-2024-007', 'ACTIVE'),
      ('TPM-PHOENIX-008', 'Phoenix Endurance', 'OP-2024-008', 'ACTIVE')
    RETURNING id, hardware_tpm_id, model_type
  `;

  console.log(`✅ Created ${drones.length} drones\n`);

  drones.forEach(d => {
    console.log(`   - ${d.hardware_tpm_id}: ${d.model_type}`);
  });

  // Insert sample flight sessions
  console.log('\n✈️  Creating flight sessions...');
  
  const sessions = await sql`
    INSERT INTO public.flight_sessions (drone_id, scheduled_start, actual_start, status_state)
    VALUES 
      (${drones[0].id}, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours', 'IN_FLIGHT'),
      (${drones[1].id}, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', 'IN_FLIGHT'),
      (${drones[2].id}, NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '30 minutes', 'IN_FLIGHT'),
      (${drones[3].id}, NOW() + INTERVAL '30 minutes', NULL, 'SCHEDULED'),
      (${drones[5].id}, NOW() + INTERVAL '1 hour', NULL, 'SCHEDULED'),
      (${drones[6].id}, NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours', 'IN_FLIGHT')
    RETURNING id, drone_id, status_state
  `;

  console.log(`✅ Created ${sessions.length} flight sessions\n`);

  // Insert sample security alerts
  console.log('🚨 Creating security alerts...');
  
  const alerts = await sql`
    INSERT INTO public.security_alerts (drone_id, session_id, alert_type, severity, message, resolved)
    VALUES 
      (${drones[0].id}, ${sessions[0].id}, 'ANOMALY_DETECTED', 'MEDIUM', 'Unusual acceleration pattern detected at 14:23 UTC', false),
      (${drones[1].id}, ${sessions[1].id}, 'GPS_SPOOFING', 'HIGH', 'Potential GPS spoofing attempt - coordinates jumped 500m', false),
      (${drones[2].id}, ${sessions[2].id}, 'SIGNAL_INTERFERENCE', 'LOW', 'Brief signal interference detected, recovered automatically', true),
      (${drones[4].id}, NULL, 'TPM_VALIDATION_FAILED', 'CRITICAL', 'TPM attestation failed - drone grounded for maintenance', false),
      (${drones[0].id}, ${sessions[0].id}, 'GEOFENCE_WARNING', 'MEDIUM', 'Approaching restricted airspace boundary', true),
      (${drones[1].id}, ${sessions[1].id}, 'COMMAND_INJECTION', 'CRITICAL', 'Suspected command injection attempt blocked by zero-trust filter', false)
    RETURNING id, alert_type, severity
  `;

  console.log(`✅ Created ${alerts.length} security alerts\n`);

  // Insert sample telemetry logs
  console.log('📊 Creating telemetry logs...');
  
  const telemetry = await sql`
    INSERT INTO public.telemetry_logs 
      (flight_session_id, latitude, longitude, altitude_gps, accel_x, accel_y, accel_z, crypto_nonce, is_valid_physics, anomaly_score)
    VALUES 
      (${sessions[0].id}, 37.7749, -122.4194, 120.50, 0.12, -0.03, 9.81, 1234567890, true, 0.05),
      (${sessions[0].id}, 37.7750, -122.4195, 121.20, 0.15, -0.02, 9.80, 1234567891, true, 0.03),
      (${sessions[0].id}, 37.7751, -122.4196, 122.00, 0.14, -0.04, 9.82, 1234567892, true, 0.04),
      (${sessions[1].id}, 40.7128, -74.0060, 95.30, 0.08, 0.02, 9.79, 1234567893, true, 0.02),
      (${sessions[1].id}, 40.7129, -74.0061, 96.10, 0.09, 0.01, 9.80, 1234567894, true, 0.06),
      (${sessions[2].id}, 34.0522, -118.2437, 150.75, 0.20, -0.05, 9.83, 1234567895, true, 0.08),
      (${sessions[2].id}, 34.0523, -118.2438, 151.50, 0.18, -0.06, 9.81, 1234567896, true, 0.07),
      (${sessions[5].id}, 51.5074, -0.1278, 80.25, 0.11, 0.03, 9.78, 1234567897, true, 0.04)
    RETURNING id, flight_session_id
  `;

  console.log(`✅ Created ${telemetry.length} telemetry log entries\n`);

  // Summary
  console.log('📈 Database Seeding Summary:');
  console.log('═'.repeat(50));
  console.log(`   Drones:           ${drones.length}`);
  console.log(`   Flight Sessions:  ${sessions.length}`);
  console.log(`   Security Alerts:  ${alerts.length}`);
  console.log(`   Telemetry Logs:   ${telemetry.length}`);
  console.log('═'.repeat(50));
  console.log('\n🎉 Database seeded successfully!');
  console.log('🌐 Refresh your browser to see the data\n');

} catch (error) {
  console.error('❌ Seeding failed:', error.message);
  console.error(error);
  process.exit(1);
} finally {
  await sql.end();
}
