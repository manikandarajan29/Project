import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const dronesTable = pgTable("drones", {
  id: uuid("id").primaryKey().defaultRandom(),
  hardwareTpmId: text("hardware_tpm_id"),
  modelType: text("model_type").notNull(),
  assignedOperatorId: text("assigned_operator_id"),
  registrationStatus: text("registration_status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertDroneSchema = createInsertSchema(dronesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertDrone = z.infer<typeof insertDroneSchema>;
export type Drone = typeof dronesTable.$inferSelect;
