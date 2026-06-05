import { Router } from "express";
import { db } from "@workspace/db";
import { securityAlertsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getAllDroneStates } from "../lib/telemetryStore";

export const fleetRouter = Router();

fleetRouter.get("/status", async (req, res): Promise<void> => {
  const states = getAllDroneStates();
  res.json(states.map((s) => ({
    droneId: s.droneId,
    modelType: s.modelType,
    safetyStatus: s.safetyStatus,
    latestLat: s.latitude,
    latestLon: s.longitude,
    altitudeGps: s.altitudeGps,
    headingGps: s.headingGps,
    speedGps: s.speedGps,
    activeSessionId: s.sessionId,
    lastSeen: s.lastSeen?.toISOString() || null,
    anomalyScore: s.anomalyScore,
    activeCommand: s.missionTarget ? {
      commandId: s.missionTarget.commandId,
      actionVector: s.missionTarget.actionVector,
      targetLocation: { lat: s.missionTarget.lat, lng: s.missionTarget.lng },
    } : null,
  })));
});

fleetRouter.get("/summary", async (req, res): Promise<void> => {
  const states = getAllDroneStates();
  const unresolvedAlerts = await db.select().from(securityAlertsTable)
    .where(eq(securityAlertsTable.resolved, false));

  res.json({
    total: states.length,
    active: states.filter((s) => s.safetyStatus === "VALID").length,
    anomaly: states.filter((s) => s.safetyStatus === "ANOMALY").length,
    disconnected: states.filter((s) => s.safetyStatus === "DISCONNECTED").length,
    meshFallback: states.filter((s) => s.safetyStatus === "MESH_FALLBACK").length,
    alertsUnresolved: unresolvedAlerts.length,
  });
});
