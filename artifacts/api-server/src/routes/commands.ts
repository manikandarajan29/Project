import { Router } from "express";
import { randomUUID } from "crypto";
import { TriggerCommandOverrideBody } from "@workspace/api-zod";
import { broadcastToClients, getDroneState, setMissionTarget } from "../lib/telemetryStore";

export const commandsRouter = Router();

const VALID_PRIMARY_TOKENS = new Set(["admin-token-1", "security-admin"]);
const VALID_COSIGN_TOKENS = new Set(["cosign-token-1", "security-cosign"]);

// Predefined target locations for command types
const COMMAND_TARGETS: Record<string, (droneState: any) => { lat: number; lng: number }> = {
  RETURN_TO_HOME: (state) => state.homeLocation || { lat: (state.latitude || 37.7749) - 0.01, lng: (state.longitude || -122.4194) + 0.01 },
  EMERGENCY_LAND: (state) => ({ lat: state.latitude || 37.7749, lng: state.longitude || -122.4194 }),
  LOITER: (state) => ({ lat: state.latitude || 37.7749, lng: state.longitude || -122.4194 }),
  TERMINATE_FLIGHT: (state) => ({ lat: state.latitude || 37.7749, lng: state.longitude || -122.4194 }),
};

commandsRouter.post("/override", async (req, res): Promise<void> => {
  const parsed = TriggerCommandOverrideBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { droneId, sessionId, actionVector, primaryAuthToken, coSigningAuthToken } = parsed.data;

  if (!VALID_PRIMARY_TOKENS.has(primaryAuthToken)) {
    res.status(401).json({ error: "Invalid primary authorization token" });
    return;
  }
  if (!VALID_COSIGN_TOKENS.has(coSigningAuthToken)) {
    res.status(401).json({ error: "Invalid co-signing authorization token" });
    return;
  }
  if (primaryAuthToken === coSigningAuthToken) {
    res.status(400).json({ error: "Primary and co-signing tokens must be from different accounts" });
    return;
  }

  const commandId = randomUUID();
  const timestamp = new Date().toISOString();

  // Get drone state and calculate target location
  const droneState = getDroneState(droneId);
  const targetResolver = COMMAND_TARGETS[actionVector] || COMMAND_TARGETS["LOITER"];
  const targetLocation = targetResolver(droneState || {});

  // Set mission target on the drone so it starts moving
  setMissionTarget(droneId, {
    lat: targetLocation.lat,
    lng: targetLocation.lng,
    actionVector,
    commandId,
  });

  // Broadcast with targetLocation so the frontend can render the route
  broadcastToClients({
    type: "COMMAND_OVERRIDE",
    data: {
      droneId,
      sessionId,
      actionVector,
      commandId,
      timestamp,
      targetLocation,
    },
  });

  req.log.info({ droneId, sessionId, actionVector, commandId, targetLocation }, "Command override triggered");

  res.json({
    commandId,
    executionStatus: "PENDING_PROPAGATION",
    timestamp,
  });
});
