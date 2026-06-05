import { Router } from "express";
import { StartAttackSimulationBody, StopAttackSimulationBody } from "@workspace/api-zod";
import { startAttack, stopAttack, getDroneState } from "../lib/telemetryStore";

export const simulationRouter = Router();

simulationRouter.post("/start", async (req, res): Promise<void> => {
  const parsed = StartAttackSimulationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { droneId, attackType = "GPS_SPOOF" } = parsed.data;

  const state = getDroneState(droneId);
  if (!state) {
    res.status(404).json({ error: "Drone not found or not active" });
    return;
  }

  startAttack(droneId, attackType);
  req.log.warn({ droneId, attackType }, "Attack simulation started");

  res.json({
    droneId,
    status: "ATTACK_ACTIVE",
    message: `${attackType} simulation started on drone ${droneId}`,
  });
});

simulationRouter.post("/stop", async (req, res): Promise<void> => {
  const parsed = StopAttackSimulationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { droneId } = parsed.data;
  stopAttack(droneId);
  req.log.info({ droneId }, "Attack simulation stopped");

  res.json({
    droneId,
    status: "ATTACK_STOPPED",
    message: `Attack simulation stopped on drone ${droneId}`,
  });
});
