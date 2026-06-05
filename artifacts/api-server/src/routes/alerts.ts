import { Router } from "express";
import { db } from "@workspace/db";
import { securityAlertsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { ResolveAlertParams, ListAlertsQueryParams } from "@workspace/api-zod";

export const alertsRouter = Router();

alertsRouter.get("/", async (req, res): Promise<void> => {
  const query = ListAlertsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let alerts = await db.select().from(securityAlertsTable);

  if (query.data.droneId) {
    alerts = alerts.filter((a) => a.droneId === query.data.droneId);
  }
  if (query.data.resolved !== undefined && query.data.resolved !== null) {
    const resolvedFilter = String(query.data.resolved) === "true";
    alerts = alerts.filter((a) => a.resolved === resolvedFilter);
  }

  res.json(alerts.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  })));
});

alertsRouter.patch("/:id/resolve", async (req, res): Promise<void> => {
  const params = ResolveAlertParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [alert] = await db.update(securityAlertsTable)
    .set({ resolved: true })
    .where(eq(securityAlertsTable.id, params.data.id))
    .returning();

  if (!alert) {
    res.status(404).json({ error: "Alert not found" });
    return;
  }

  res.json({ ...alert, createdAt: alert.createdAt.toISOString() });
});
