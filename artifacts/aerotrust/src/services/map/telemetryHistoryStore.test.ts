import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { 
  TelemetryHistoryStoreImpl, 
  haversineDistance, 
  calculateBearing 
} from './telemetryHistoryStore';
import type { TrajectoryPoint } from '@/types/map';

describe('TelemetryHistoryStore', () => {
  let store: TelemetryHistoryStoreImpl;

  beforeEach(() => {
    store = new TelemetryHistoryStoreImpl();
  });

  // ---------------------------------------------------------------------------
  // Unit Tests
  // ---------------------------------------------------------------------------

  it('should successfully store trajectory points', () => {
    const pt: TrajectoryPoint = {
      latitude: 37.7749,
      longitude: -122.4194,
      altitude: 100,
      timestamp: new Date().toISOString(),
    };

    store.addPoint('drone-1', pt);
    const history = store.getTrajectory('drone-1');
    expect(history).toHaveLength(1);
    expect(history[0].latitude).toBe(pt.latitude);
  });

  it('should reject points within 10 meters (deduplication)', () => {
    const pt1: TrajectoryPoint = {
      latitude: 37.7749,
      longitude: -122.4194,
      timestamp: new Date().toISOString(),
    };
    
    // ~1 meter away
    const pt2: TrajectoryPoint = {
      latitude: 37.77491,
      longitude: -122.4194,
      timestamp: new Date(Date.now() + 1000).toISOString(),
    };

    store.addPoint('drone-1', pt1);
    store.addPoint('drone-1', pt2);

    expect(store.getTrajectory('drone-1')).toHaveLength(1);
  });

  it('should accept points further than 10 meters', () => {
    const pt1: TrajectoryPoint = {
      latitude: 37.7749,
      longitude: -122.4194,
      timestamp: new Date().toISOString(),
    };
    
    // ~100 meters away
    const pt2: TrajectoryPoint = {
      latitude: 37.7758,
      longitude: -122.4194,
      timestamp: new Date(Date.now() + 1000).toISOString(),
    };

    store.addPoint('drone-1', pt1);
    store.addPoint('drone-1', pt2);

    expect(store.getTrajectory('drone-1')).toHaveLength(2);
  });

  it('should prune old points correctly (> 1 hour old)', () => {
    const now = Date.now();
    const oldPoint: TrajectoryPoint = {
      latitude: 37.7749,
      longitude: -122.4194,
      timestamp: new Date(now - 3601000).toISOString(), // 1 hour + 1 sec ago
    };
    const newPoint: TrajectoryPoint = {
      latitude: 37.7849,
      longitude: -122.4194,
      timestamp: new Date(now).toISOString(),
    };

    store.addPoint('drone-1', oldPoint);
    store.addPoint('drone-1', newPoint);

    // Prune points older than 1 hour (3600 seconds)
    store.pruneOldPoints(3600);

    const history = store.getTrajectory('drone-1');
    expect(history).toHaveLength(1);
    expect(history[0].latitude).toBe(newPoint.latitude);
  });

  it('should handle antimeridian crossing in bearing calculations', () => {
    const from = { latitude: 0, longitude: 179 };
    const to = { latitude: 0, longitude: -179 }; // Crossing 180 deg longitude

    const heading = calculateBearing(from, to);
    // Heading should be 90 degrees (East)
    expect(heading).toBeCloseTo(90, 0);
  });

  it('should handle poles proximity in bearing calculations', () => {
    const from = { latitude: 89.9, longitude: 0 };
    const to = { latitude: 89.9, longitude: 90 };

    const heading = calculateBearing(from, to);
    expect(heading).toBeGreaterThanOrEqual(0);
    expect(heading).toBeLessThanOrEqual(360);
  });

  // ---------------------------------------------------------------------------
  // Property-Based Tests (using fast-check)
  // ---------------------------------------------------------------------------

  it('Property: Distance between same point is always 0 meters', () => {
    fc.assert(
      fc.property(
        fc.record({
          latitude: fc.double({ min: -90, max: 90, noNaN: true, noInfinity: true }),
          longitude: fc.double({ min: -180, max: 180, noNaN: true, noInfinity: true }),
        }),
        (pos) => {
          const dist = haversineDistance(pos, pos);
          return dist === 0;
        }
      )
    );
  });

  it('Property: Heading result is always between 0 and 360 degrees', () => {
    fc.assert(
      fc.property(
        fc.record({
          latitude: fc.double({ min: -89.9, max: 89.9, noNaN: true, noInfinity: true }),
          longitude: fc.double({ min: -179.9, max: 179.9, noNaN: true, noInfinity: true }),
        }),
        fc.record({
          latitude: fc.double({ min: -89.9, max: 89.9, noNaN: true, noInfinity: true }),
          longitude: fc.double({ min: -179.9, max: 179.9, noNaN: true, noInfinity: true }),
        }),
        (from, to) => {
          const heading = calculateBearing(from, to);
          return heading >= 0 && heading <= 360;
        }
      )
    );
  });

  it('Property: Adding N points never exceeds 500-point capacity', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 600 }),
        (n) => {
          const testStore = new TelemetryHistoryStoreImpl();
          const baseTime = Date.now();

          for (let i = 0; i < n; i++) {
            testStore.addPoint('drone-1', {
              // Increment coordinate by 0.001 deg (~100m) to bypass deduplication
              latitude: 37.7749 + i * 0.001,
              longitude: -122.4194,
              timestamp: new Date(baseTime + i * 1000).toISOString(),
            });
          }

          const history = testStore.getTrajectory('drone-1');
          return history.length <= 500;
        }
      )
    );
  });

  it('Property: Distance from A to B equals distance from B to A (commutativity)', () => {
    fc.assert(
      fc.property(
        fc.record({
          latitude: fc.double({ min: -90, max: 90, noNaN: true, noInfinity: true }),
          longitude: fc.double({ min: -180, max: 180, noNaN: true, noInfinity: true }),
        }),
        fc.record({
          latitude: fc.double({ min: -90, max: 90, noNaN: true, noInfinity: true }),
          longitude: fc.double({ min: -180, max: 180, noNaN: true, noInfinity: true }),
        }),
        (a, b) => {
          const distAB = haversineDistance(a, b);
          const distBA = haversineDistance(b, a);
          // Allow minor floating point variances (delta < 0.001 meters)
          return Math.abs(distAB - distBA) < 0.001;
        }
      )
    );
  });
});
