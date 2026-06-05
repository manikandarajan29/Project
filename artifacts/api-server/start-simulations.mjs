#!/usr/bin/env node
/**
 * Start Telemetry Simulations
 * Starts active telemetry for a few drones to make them appear in-flight
 */

import { config } from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, '.env.local') });

const API_URL = 'http://localhost:5000/api';

async function startSimulations() {
  try {
    console.log('🚁 Starting drone simulations...\n');

    // Get all drones
    const dronesRes = await fetch(`${API_URL}/drones`);
    const drones = await dronesRes.json();

    if (drones.length === 0) {
      console.log('❌ No drones found. Run seed-data.mjs first!');
      return;
    }

    console.log(`📋 Found ${drones.length} drones\n`);

    // Start flight sessions for the first 3-4 drones
    const activeDrones = drones.slice(0, 4);
    
    for (const drone of activeDrones) {
      console.log(`🛫 Starting flight session for ${drone.hardwareTpmId}...`);
      
      // Create flight session
      const sessionRes = await fetch(`${API_URL}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          droneId: drone.id,
          scheduledStart: new Date().toISOString(),
          statusState: 'IN_FLIGHT'
        })
      });

      if (!sessionRes.ok) {
        console.log(`   ❌ Failed to create session: ${sessionRes.statusText}`);
        continue;
      }

      const session = await sessionRes.json();
      console.log(`   ✅ Session ${session.id} created`);

      // Add a small delay between starts
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log('\n✨ Simulations started!');
    console.log('📊 Refresh your browser to see active drones on the map\n');
    console.log('💡 Tip: Telemetry will stream via WebSocket automatically\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

startSimulations();
