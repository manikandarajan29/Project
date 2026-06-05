import { pgTable, serial, integer, numeric, timestamp, boolean, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { flightSessionsTable } from "./flightSessions";

export const telemetryLogsTable = pgTable("telemetry_logs", {
  id: serial("id").primaryKey(),
  flightSessionId: integer("flight_session_id").notNull().references(() => flightSessionsTable.id),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  latitude: numeric("latitude", { precision: 12, scale: 8 }).notNull(),
  longitude: numeric("longitude", { precision: 12, scale: 8 }).notNull(),
  altitudeGps: numeric("altitude_gps", { precision: 8, scale: 2 }),
  accelX: numeric("accel_x", { precision: 8, scale: 4 }),
  accelY: numeric("accel_y", { precision: 8, scale: 4 }),
  accelZ: numeric("accel_z", { precision: 8, scale: 4 }),
  cryptoNonce: bigint("crypto_nonce", { mode: "number" }),
  isValidPhysics: boolean("is_valid_physics").notNull().default(true),
  anomalyScore: numeric("anomaly_score", { precision: 5, scale: 4 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTelemetryLogSchema = createInsertSchema(telemetryLogsTable).omit({ id: true, createdAt: true });
export type InsertTelemetryLog = z.infer<typeof insertTelemetryLogSchema>;
export type TelemetryLog = typeof telemetryLogsTable.$inferSelect;
