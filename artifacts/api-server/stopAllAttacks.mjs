// stopAllAttacks.mjs - stops any active attack on all drones
import { getAllDroneStates, stopAttack } from "./src/lib/telemetryStore.js";

async function main() {
  const drones = getAllDroneStates();
  for (const d of drones) {
    if (d.isUnderAttack) {
      console.log(`Stopping attack for ${d.droneId}`);
      stopAttack(d.droneId);
    }
  }
  console.log('All attacks stopped');
}

main();
