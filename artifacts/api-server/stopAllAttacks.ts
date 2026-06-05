import { getAllDroneStates, stopAttack } from "./src/lib/telemetryStore.ts";

async function main() {
    const drones = getAllDroneStates();
    for (const d of drones) {
        if (d.isUnderAttack) {
            console.log(`stopping attack for ${d.droneId}`);
            stopAttack(d.droneId);
        }
    }
    console.log("All Attacks Stopped");
}

main();