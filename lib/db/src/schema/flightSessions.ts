import { pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { dronesTable } from "./drones";

export const flightSessionsTable = pgTable("flight_sessions", {
  id: serial("id").primaryKey(),
  droneId: uuid("drone_id").notNull().references(() => dronesTable.id),
  scheduledStart: timestamp("scheduled_start", { withTimezone: true }),
  actualStart: timestamp("actual_start", { withTimezone: true }),
  actualEnd: timestamp("actual_end", { withTimezone: true }),
  statusState: text("status_state").notNull().default("SCHEDULED"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertFlightSessionSchema = createInsertSchema(flightSessionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFlightSession = z.infer<typeof insertFlightSessionSchema>;
export type FlightSession = typeof flightSessionsTable.$inferSelect;
