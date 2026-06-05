import { WebSocketServer, WebSocket } from "ws";
import { logger } from "./logger";
import { validateKinematics, TelemetryPoint } from "./kinematic";
import { db } from "@workspace/db";
import { telemetryLogsTable, securityAlertsTable, flightSessionsTable, dronesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface MissionTarget {
  lat: number;
  lng: number;
  actionVector: string;
  commandId: string;
}

export interface LiveDroneState {
  droneId: string;
  modelType: string;
  sessionId: number | null;
  latitude: number | null;
  longitude: number | null;
  altitudeGps: number | null;
  headingGps: number | null;
  speedGps: number | null;
  safetyStatus: "VALID" | "ANOMALY" | "DISCONNECTED" | "MESH_FALLBACK";
  lastSeen: Date | null;
  anomalyScore: number;
  isUnderAttack: boolean;
  attackType?: string;
  nonce: number;
  missionTarget: MissionTarget | null;
  homeLocation: { lat: number; lng: number } | null;
}

const droneStates = new Map<string, LiveDroneState>();
const lastTelemetry = new Map<string, TelemetryPoint>();
const simulationIntervals = new Map<string, ReturnType<typeof setInterval>>();
const telemetryIntervals = new Map<string, ReturnType<typeof setInterval>>();
let wss: WebSocketServer | null = null;

// Predefined mission routes for variety
const MISSION_ROUTES: Array<{ lat: number; lng: number }[]> = [
  // Route 1: San Francisco circuit
  [
    { lat: 37.7849, lng: -122.4094 },
    { lat: 37.7900, lng: -122.4000 },
    { lat: 37.7950, lng: -122.4100 },
    { lat: 37.7849, lng: -122.4094 },
  ],
  // Route 2: Bay area patrol
  [
    { lat: 37.7650, lng: -122.4300 },
    { lat: 37.7700, lng: -122.4200 },
    { lat: 37.7750, lng: -122.4100 },
    { lat: 37.7650, lng: -122.4300 },
  ],
  // Route 3: Downtown sweep
  [
    { lat: 37.7800, lng: -122.4150 },
    { lat: 37.7850, lng: -122.4050 },
    { lat: 37.7900, lng: -122.4150 },
    { lat: 37.7800, lng: -122.4150 },
  ],
  // Route 4: Coastal patrol
  [
    { lat: 37.7700, lng: -122.4400 },
    { lat: 37.7750, lng: -122.4350 },
    { lat: 37.7800, lng: -122.4250 },
    { lat: 37.7700, lng: -122.4400 },
  ],
];

function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  return ((θ * 180) / Math.PI + 360) % 360;
}

function haversineDistanceLocal(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function initWebSocket(server: import("http").Server) {
  wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket) => {
    logger.info("WebSocket client connected");

    // Send full fleet snapshot on connect
    const states = Array.from(droneStates.values());
    ws.send(JSON.stringify({
      type: "FLEET_SNAPSHOT",
      data: states.map((s) => ({
        droneId: s.droneId,
        modelType: s.modelType,
        latestLat: s.latitude,
        latestLon: s.longitude,
        altitudeGps: s.altitudeGps,
        headingGps: s.headingGps,
        speedGps: s.speedGps,
        safetyStatus: s.safetyStatus,
        anomalyScore: s.anomalyScore,
        lastSeen: s.lastSeen?.toISOString() || null,
        activeSessionId: s.sessionId,
        activeCommand: s.missionTarget ? {
          commandId: s.missionTarget.commandId,
          actionVector: s.missionTarget.actionVector,
          targetLocation: { lat: s.missionTarget.lat, lng: s.missionTarget.lng },
        } : null,
      })),
    }));

    ws.on("close", () => {
      logger.info("WebSocket client disconnected");
    });
  });

  logger.info("WebSocket server initialized at /ws");
}

export function broadcastToClients(message: object) {
  if (!wss) return;
  const payload = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

export function getDroneState(droneId: string): LiveDroneState | undefined {
  return droneStates.get(droneId);
}

export function getAllDroneStates(): LiveDroneState[] {
  return Array.from(droneStates.values());
}

export function initDroneState(droneId: string, modelType: string) {
  if (!droneStates.has(droneId)) {
    droneStates.set(droneId, {
      droneId,
      modelType,
      sessionId: null,
      latitude: null,
      longitude: null,
      altitudeGps: null,
      headingGps: null,
      speedGps: null,
      safetyStatus: "DISCONNECTED",
      lastSeen: null,
      anomalyScore: 0,
      isUnderAttack: false,
      nonce: Math.floor(Math.random() * 1000),
      missionTarget: null,
      homeLocation: null,
    });
  }
}

/**
 * Set a mission target for a drone - makes it move toward the target
 */
export function setMissionTarget(droneId: string, target: MissionTarget) {
  const state = droneStates.get(droneId);
  if (!state) return;
  state.missionTarget = target;
  logger.info({ droneId, target }, "Mission target set");
}

export async function startTelemetrySimulation(droneId: string, sessionId: number) {
  if (telemetryIntervals.has(droneId)) {
    clearInterval(telemetryIntervals.get(droneId)!);
  }

  const state = droneStates.get(droneId);
  if (!state) return;

  state.sessionId = sessionId;
  state.safetyStatus = "VALID";

  // Assign a starting position based on route index
  const routeIndex = Array.from(droneStates.keys()).indexOf(droneId) % MISSION_ROUTES.length;
  const route = MISSION_ROUTES[routeIndex];
  const startPoint = route[0];

  // Add slight randomization so drones aren't stacked
  const jitter = () => (Math.random() - 0.5) * 0.005;

  if (!state.latitude) {
    state.latitude = startPoint.lat + jitter();
    state.longitude = startPoint.lng + jitter();
    state.altitudeGps = 50 + Math.random() * 100;
  }

  // Store home location
  if (state.latitude !== null && state.longitude !== null) {
    state.homeLocation = { lat: state.latitude, lng: state.longitude };
  }

  // Automatically assign initial mission route waypoint
  const waypointIndex = 1; // Start heading to waypoint 1
  if (!state.missionTarget) {
    state.missionTarget = {
      lat: route[waypointIndex].lat,
      lng: route[waypointIndex].lng,
      actionVector: "PATROL",
      commandId: `auto-${sessionId}`,
    };
  }

  // Drone movement speed: ~15 m/s equivalent in degrees
  const SPEED_MS = 15; // meters per second
  const TICK_MS = 500; // telemetry tick every 500ms 
  const ARRIVAL_THRESHOLD = 50; // meters - close enough to waypoint

  let currentWaypointIdx = waypointIndex;

  const interval = setInterval(async () => {
    const currentState = droneStates.get(droneId);
    if (!currentState) return;

    const isUnderAttack = currentState.isUnderAttack;
    const attackType = currentState.attackType;

    const prevLat = currentState.latitude || startPoint.lat;
    const prevLon = currentState.longitude || startPoint.lng;

    let newLat: number;
    let newLon: number;

    if (currentState.missionTarget && !isUnderAttack) {
      // Move toward mission target
      const targetLat = currentState.missionTarget.lat;
      const targetLon = currentState.missionTarget.lng;

      const distToTarget = haversineDistanceLocal(prevLat, prevLon, targetLat, targetLon);

      if (distToTarget < ARRIVAL_THRESHOLD) {
        // Arrived at waypoint - move to next one in route
        currentWaypointIdx = (currentWaypointIdx + 1) % route.length;
        currentState.missionTarget = {
          lat: route[currentWaypointIdx].lat,
          lng: route[currentWaypointIdx].lng,
          actionVector: currentState.missionTarget.actionVector,
          commandId: currentState.missionTarget.commandId,
        };

        // Broadcast waypoint arrival
        broadcastToClients({
          type: "COMMAND_OVERRIDE",
          data: {
            droneId,
            actionVector: currentState.missionTarget.actionVector,
            commandId: currentState.missionTarget.commandId,
            targetLocation: { lat: currentState.missionTarget.lat, lng: currentState.missionTarget.lng },
          },
        });
      }

      // Calculate movement vector toward target
      const bearing = calculateBearing(prevLat, prevLon, targetLat, targetLon);
      const bearingRad = (bearing * Math.PI) / 180;

      // Distance to move this tick
      const moveDistance = SPEED_MS * (TICK_MS / 1000); // meters
      const moveDegLat = (moveDistance / 111320); // rough conversion
      const moveDegLon = (moveDistance / (111320 * Math.cos((prevLat * Math.PI) / 180)));

      newLat = prevLat + moveDegLat * Math.cos(bearingRad) + (Math.random() - 0.5) * 0.00002;
      newLon = prevLon + moveDegLon * Math.sin(bearingRad) + (Math.random() - 0.5) * 0.00002;

      // Update heading and speed
      currentState.headingGps = bearing;
      currentState.speedGps = SPEED_MS + (Math.random() - 0.5) * 2;
    } else {
      // Random walk (fallback or under attack)
      let deltaLat = (Math.random() - 0.5) * 0.0002;
      let deltaLon = (Math.random() - 0.5) * 0.0002;

      if (isUnderAttack && attackType === "GPS_SPOOF") {
        deltaLat = (Math.random() - 0.5) * 0.005;
        deltaLon = (Math.random() - 0.5) * 0.005;
      }

      newLat = prevLat + deltaLat;
      newLon = prevLon + deltaLon;

      // Calculate heading from movement
      currentState.headingGps = calculateBearing(prevLat, prevLon, newLat, newLon);
      currentState.speedGps = haversineDistanceLocal(prevLat, prevLon, newLat, newLon) / (TICK_MS / 1000);
    }

    const newAlt = Math.max(10, (currentState.altitudeGps || 75) + (Math.random() - 0.5) * 5);

    const accelX = (Math.random() - 0.5) * 2 + (isUnderAttack ? (Math.random() - 0.5) * 0.5 : 0);
    const accelY = (Math.random() - 0.5) * 2 + (isUnderAttack ? (Math.random() - 0.5) * 0.5 : 0);
    const accelZ = -9.8 + (Math.random() - 0.5) * 0.5;

    currentState.nonce += 1;
    if (isUnderAttack && attackType === "REPLAY_ATTACK") {
      currentState.nonce -= 2;
    }

    const now = new Date();
    const currentPoint: TelemetryPoint = {
      latitude: newLat,
      longitude: newLon,
      altitudeGps: newAlt,
      accelX,
      accelY,
      accelZ,
      cryptoNonce: currentState.nonce,
      timestamp: now,
    };

    let isValidPhysics = true;
    let anomalyScore = 0;

    const prevPoint = lastTelemetry.get(droneId);
    if (prevPoint) {
      const validation = validateKinematics(prevPoint, currentPoint);
      isValidPhysics = validation.isValidPhysics;
      anomalyScore = validation.anomalyScore;

      if (!isValidPhysics && currentState.safetyStatus !== "ANOMALY") {
        currentState.safetyStatus = "ANOMALY";
        logger.warn({ droneId, reason: validation.reason }, "Kinematic anomaly detected");

        await securityAlertsTable && db.insert(securityAlertsTable).values({
          droneId,
          sessionId,
          alertType: isUnderAttack && attackType === "REPLAY_ATTACK" ? "NONCE_REPLAY" : "GPS_SPOOF",
          severity: anomalyScore > 0.7 ? "CRITICAL" : anomalyScore > 0.5 ? "HIGH" : "MEDIUM",
          message: validation.reason || "Kinematic anomaly detected",
          resolved: false,
        }).catch((err: unknown) => logger.error({ err }, "Failed to insert alert"));

        await db.update(flightSessionsTable)
          .set({ statusState: "ANOMALY" })
          .where(eq(flightSessionsTable.id, sessionId))
          .catch((err: unknown) => logger.error({ err }, "Failed to update session status"));
      } else if (isValidPhysics && currentState.safetyStatus === "ANOMALY" && !isUnderAttack) {
        currentState.safetyStatus = "VALID";
      }
    }

    lastTelemetry.set(droneId, currentPoint);

    currentState.latitude = newLat;
    currentState.longitude = newLon;
    currentState.altitudeGps = newAlt;
    currentState.lastSeen = now;
    currentState.anomalyScore = anomalyScore;

    try {
      await db.insert(telemetryLogsTable).values({
        flightSessionId: sessionId,
        timestamp: now,
        latitude: String(newLat.toFixed(8)),
        longitude: String(newLon.toFixed(8)),
        altitudeGps: String(newAlt.toFixed(2)),
        accelX: String(accelX.toFixed(4)),
        accelY: String(accelY.toFixed(4)),
        accelZ: String(accelZ.toFixed(4)),
        cryptoNonce: currentState.nonce,
        isValidPhysics,
        anomalyScore: String(anomalyScore.toFixed(4)),
      });
    } catch (err) {
      logger.error({ err }, "Failed to insert telemetry log");
    }

    broadcastToClients({
      type: "TELEMETRY_UPDATE",
      data: {
        droneId,
        flightSessionId: sessionId,
        latitude: newLat,
        longitude: newLon,
        altitudeGps: newAlt,
        headingGps: currentState.headingGps,
        speedGps: currentState.speedGps,
        safetyStatus: currentState.safetyStatus,
        anomalyScore,
        isValidPhysics,
        sessionId,
        timestamp: now.toISOString(),
        statusState: currentState.safetyStatus,
        missionTarget: currentState.missionTarget ? {
          lat: currentState.missionTarget.lat,
          lng: currentState.missionTarget.lng,
          actionVector: currentState.missionTarget.actionVector,
        } : null,
      },
    });
  }, TICK_MS);

  telemetryIntervals.set(droneId, interval);
  logger.info({ droneId, sessionId }, "Started telemetry simulation");
}

export function stopTelemetrySimulation(droneId: string) {
  const interval = telemetryIntervals.get(droneId);
  if (interval) {
    clearInterval(interval);
    telemetryIntervals.delete(droneId);
  }
  const state = droneStates.get(droneId);
  if (state) {
    state.safetyStatus = "DISCONNECTED";
    state.sessionId = null;
    state.missionTarget = null;
    state.headingGps = null;
    state.speedGps = null;
  }
  lastTelemetry.delete(droneId);
}

export function startAttack(droneId: string, attackType: string) {
  const state = droneStates.get(droneId);
  if (state) {
    state.isUnderAttack = true;
    state.attackType = attackType;
    logger.warn({ droneId, attackType }, "Attack simulation started");
  }
}

export function stopAttack(droneId: string) {
  const state = droneStates.get(droneId);
  if (state) {
    state.isUnderAttack = false;
    state.attackType = undefined;
    state.safetyStatus = "VALID";
    logger.info({ droneId }, "Attack simulation stopped");
  }
}

export async function loadDroneStates() {
  try {
    const drones = await db.select().from(dronesTable);
    for (const drone of drones) {
      initDroneState(drone.id, drone.modelType);
    }
    logger.info({ count: drones.length }, "Loaded drone states");

    // Auto-start simulations for any existing IN_FLIGHT sessions
    const sessions = await db.select().from(flightSessionsTable);
    for (const session of sessions) {
      if (session.statusState === "IN_FLIGHT" || session.statusState === "ANOMALY") {
        await startTelemetrySimulation(session.droneId, session.id);
        logger.info({ droneId: session.droneId, sessionId: session.id }, "Auto-started simulation for existing session");
      }
    }
  } catch (err) {
    logger.error({ err }, "Failed to load drone states");
  }
}
