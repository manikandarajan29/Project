import { Router } from "express";
import { db } from "@workspace/db";
import { dronesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  RegisterDroneBody,
  UpdateDroneBody,
  GetDroneParams,
  UpdateDroneParams,
  DeleteDroneParams,
} from "@workspace/api-zod";
import { initDroneState } from "../lib/telemetryStore";

export const dronesRouter = Router();

dronesRouter.get("/", async (req, res): Promise<void> => {
  const drones = await db.select().from(dronesTable);
  res.json(drones.map((d) => ({
    ...d,
    createdAt: d.createdAt.toISOString(),
  })));
});

dronesRouter.post("/", async (req, res): Promise<void> => {
  const parsed = RegisterDroneBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [drone] = await db.insert(dronesTable).values(parsed.data).returning();
  initDroneState(drone.id, drone.modelType);
  res.status(201).json({ ...drone, createdAt: drone.createdAt.toISOString() });
});

dronesRouter.get("/:id", async (req, res): Promise<void> => {
  const params = GetDroneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [drone] = await db.select().from(dronesTable).where(eq(dronesTable.id, params.data.id));
  if (!drone) {
    res.status(404).json({ error: "Drone not found" });
    return;
  }
  res.json({ ...drone, createdAt: drone.createdAt.toISOString() });
});

dronesRouter.patch("/:id", async (req, res): Promise<void> => {
  const params = UpdateDroneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateDroneBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [drone] = await db.update(dronesTable)
    .set(body.data)
    .where(eq(dronesTable.id, params.data.id))
    .returning();
  if (!drone) {
    res.status(404).json({ error: "Drone not found" });
    return;
  }
  res.json({ ...drone, createdAt: drone.createdAt.toISOString() });
});

dronesRouter.delete("/:id", async (req, res): Promise<void> => {
  const params = DeleteDroneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(dronesTable).where(eq(dronesTable.id, params.data.id));
  res.status(204).send();
});
