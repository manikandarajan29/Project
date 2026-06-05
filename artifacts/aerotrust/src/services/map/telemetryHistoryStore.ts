/**
 * TelemetryHistoryStore - Manages trajectory history for drones
 * 
 * Stores telemetry points, calculates headings/distances using
 * spherical geometry, and auto-prunes old/duplicate points.
 */
import type {
  TelemetryHistoryStore as ITelemetryHistoryStore,
  TrajectoryPoint,
  Position,
} from '@/types/map';
import { MAP_CONSTANTS } from '@/types/map';

/**
 * Calculates the great-circle distance between two points on Earth
 * using the Haversine formula.
 * @returns Distance in meters
 */
export function haversineDistance(from: Position, to: Position): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (from.latitude * Math.PI) / 180;
  const φ2 = (to.latitude * Math.PI) / 180;
  const Δφ = ((to.latitude - from.latitude) * Math.PI) / 180;
  const Δλ = ((to.longitude - from.longitude) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Calculates the initial bearing (forward azimuth) from one point to another.
 * @returns Bearing in degrees (0-360)
 */
export function calculateBearing(from: Position, to: Position): number {
  const φ1 = (from.latitude * Math.PI) / 180;
  const φ2 = (to.latitude * Math.PI) / 180;
  const Δλ = ((to.longitude - from.longitude) * Math.PI) / 180;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  const θ = Math.atan2(y, x);
  return ((θ * 180) / Math.PI + 360) % 360;
}

/**
 * Implementation of TelemetryHistoryStore
 * 
 * Features:
 * - Deduplication: Ignores points within 10m of the last stored point
 * - Capacity limit: Max 500 points per drone
 * - Age pruning: Auto-prunes points older than 1 hour
 * - Chronological ordering maintained
 */
export class TelemetryHistoryStoreImpl implements ITelemetryHistoryStore {
  private trajectories = new Map<string, TrajectoryPoint[]>();

  addPoint(droneId: string, point: TrajectoryPoint): void {
    let trajectory = this.trajectories.get(droneId);
    if (!trajectory) {
      trajectory = [];
      this.trajectories.set(droneId, trajectory);
    }

    // Deduplication: skip if too close to last point
    if (trajectory.length > 0) {
      const lastPoint = trajectory[trajectory.length - 1];
      const distance = this.calculateDistance(
        { latitude: lastPoint.latitude, longitude: lastPoint.longitude },
        { latitude: point.latitude, longitude: point.longitude }
      );
      if (distance < MAP_CONSTANTS.MIN_TRAJECTORY_DISTANCE) {
        return;
      }
    }

    trajectory.push(point);

    // Enforce max capacity
    if (trajectory.length > MAP_CONSTANTS.MAX_TRAJECTORY_POINTS) {
      trajectory.splice(
        0,
        trajectory.length - MAP_CONSTANTS.MAX_TRAJECTORY_POINTS
      );
    }
  }

  getTrajectory(droneId: string, maxAge?: number): TrajectoryPoint[] {
    const trajectory = this.trajectories.get(droneId);
    if (!trajectory) return [];

    if (maxAge !== undefined) {
      const cutoff = Date.now() - maxAge * 1000;
      return trajectory.filter(
        (p) => new Date(p.timestamp).getTime() >= cutoff
      );
    }

    return [...trajectory];
  }

  calculateHeading(from: Position, to: Position): number {
    return calculateBearing(from, to);
  }

  calculateDistance(from: Position, to: Position): number {
    return haversineDistance(from, to);
  }

  pruneOldPoints(maxAge: number): void {
    const cutoff = Date.now() - maxAge * 1000;
    for (const [droneId, trajectory] of this.trajectories) {
      const pruned = trajectory.filter(
        (p) => new Date(p.timestamp).getTime() >= cutoff
      );
      if (pruned.length === 0) {
        this.trajectories.delete(droneId);
      } else {
        this.trajectories.set(droneId, pruned);
      }
    }
  }

  clear(droneId: string): void {
    this.trajectories.delete(droneId);
  }

  /** Get number of drones being tracked */
  get droneCount(): number {
    return this.trajectories.size;
  }

  /** Get all tracked drone IDs */
  getDroneIds(): string[] {
    return Array.from(this.trajectories.keys());
  }
}

// Singleton instance
let storeInstance: TelemetryHistoryStoreImpl | null = null;

export function getTelemetryHistoryStore(): TelemetryHistoryStoreImpl {
  if (!storeInstance) {
    storeInstance = new TelemetryHistoryStoreImpl();
  }
  return storeInstance;
}

export function resetTelemetryHistoryStore(): void {
  storeInstance = null;
}
