import { Router } from "express";
import { db } from "@workspace/db";
import { flightSessionsTable, telemetryLogsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  CreateSessionBody,
  GetSessionParams,
  UpdateSessionParams,
  UpdateSessionBody,
  ListSessionsQueryParams,
  ListTelemetryQueryParams,
} from "@workspace/api-zod";
import { startTelemetrySimulation, stopTelemetrySimulation } from "../lib/telemetryStore";

export const sessionsRouter = Router();
export const telemetryRouter = Router();

sessionsRouter.get("/", async (req, res): Promise<void> => {
  const query = ListSessionsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let sessions = await db.select().from(flightSessionsTable);

  if (query.data.droneId) {
    sessions = sessions.filter((s) => s.droneId === query.data.droneId);
  }
  if (query.data.status) {
    sessions = sessions.filter((s) => s.statusState === query.data.status);
  }

  res.json(sessions.map((s) => ({
    ...s,
    scheduledStart: s.scheduledStart?.toISOString() || null,
    actualStart: s.actualStart?.toISOString() || null,
    actualEnd: s.actualEnd?.toISOString() || null,
    createdAt: s.createdAt.toISOString(),
  })));
});

sessionsRouter.post("/", async (req, res): Promise<void> => {
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [session] = await db.insert(flightSessionsTable).values({
    droneId: parsed.data.droneId,
    scheduledStart: parsed.data.scheduledStart ? new Date(parsed.data.scheduledStart) : null,
    statusState: "IN_FLIGHT",
    actualStart: new Date(),
  }).returning();

  await startTelemetrySimulation(parsed.data.droneId, session.id);

  res.status(201).json({
    ...session,
    scheduledStart: session.scheduledStart?.toISOString() || null,
    actualStart: session.actualStart?.toISOString() || null,
    actualEnd: session.actualEnd?.toISOString() || null,
    createdAt: session.createdAt.toISOString(),
  });
});

sessionsRouter.get("/:id", async (req, res): Promise<void> => {
  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [session] = await db.select().from(flightSessionsTable)
    .where(eq(flightSessionsTable.id, params.data.id));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json({
    ...session,
    scheduledStart: session.scheduledStart?.toISOString() || null,
    actualStart: session.actualStart?.toISOString() || null,
    actualEnd: session.actualEnd?.toISOString() || null,
    createdAt: session.createdAt.toISOString(),
  });
});

sessionsRouter.patch("/:id", async (req, res): Promise<void> => {
  const params = UpdateSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateSessionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (body.data.statusState) updateData.statusState = body.data.statusState;
  if (body.data.actualStart) updateData.actualStart = new Date(body.data.actualStart);
  if (body.data.actualEnd) updateData.actualEnd = new Date(body.data.actualEnd);

  if (body.data.statusState === "COMPLETED" || body.data.statusState === "ABORTED") {
    updateData.actualEnd = new Date();
  }

  const [session] = await db.update(flightSessionsTable)
    .set(updateData)
    .where(eq(flightSessionsTable.id, params.data.id))
    .returning();

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  if (body.data.statusState === "COMPLETED" || body.data.statusState === "ABORTED") {
    stopTelemetrySimulation(session.droneId);
  }

  res.json({
    ...session,
    scheduledStart: session.scheduledStart?.toISOString() || null,
    actualStart: session.actualStart?.toISOString() || null,
    actualEnd: session.actualEnd?.toISOString() || null,
    createdAt: session.createdAt.toISOString(),
  });
});

telemetryRouter.get("/", async (req, res): Promise<void> => {
  const query = ListTelemetryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const limit = query.data.limit || 100;

  const logs = await db.select().from(telemetryLogsTable)
    .where(eq(telemetryLogsTable.flightSessionId, query.data.sessionId))
    .limit(limit);

  res.json(logs.map((l) => ({
    id: l.id,
    flightSessionId: l.flightSessionId,
    timestamp: l.timestamp.toISOString(),
    latitude: Number(l.latitude),
    longitude: Number(l.longitude),
    altitudeGps: l.altitudeGps ? Number(l.altitudeGps) : null,
    accelX: l.accelX ? Number(l.accelX) : null,
    accelY: l.accelY ? Number(l.accelY) : null,
    accelZ: l.accelZ ? Number(l.accelZ) : null,
    cryptoNonce: l.cryptoNonce,
    isValidPhysics: l.isValidPhysics,
    anomalyScore: l.anomalyScore ? Number(l.anomalyScore) : null,
  })));
});
