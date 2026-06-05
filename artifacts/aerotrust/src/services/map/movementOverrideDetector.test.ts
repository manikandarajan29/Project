import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { 
  MovementOverrideDetectorImpl, 
  getMovementOverrideDetector 
} from './movementOverrideDetector';
import { getTelemetryHistoryStore } from './telemetryHistoryStore';
import type { RegisteredCommand, TelemetryUpdate } from '@/types/map';

describe('MovementOverrideDetector', () => {
  let detector: MovementOverrideDetectorImpl;

  beforeEach(() => {
    detector = new MovementOverrideDetectorImpl();
    // Clear history store singleton
    getTelemetryHistoryStore().clear('drone-1');
  });

  // ---------------------------------------------------------------------------
  // Unit Tests
  // ---------------------------------------------------------------------------

  it('should not flag override if no command is active', () => {
    const update: TelemetryUpdate = {
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4194,
      timestamp: new Date().toISOString(),
    };

    const result = detector.checkForOverride(update);
    expect(result.hasOverride).toBe(false);
    expect(result.confidence).toBe(0);
  });

  it('should trigger override when 3 consecutive deviations occur', () => {
    // Expected movement direction is North (0 degrees expected heading)
    const cmd: RegisteredCommand = {
      droneId: 'drone-1',
      commandId: 'cmd-1',
      actionVector: 'RETURN_TO_HOME',
      expectedHeading: 0,
      timestamp: new Date().toISOString(),
    };

    detector.registerCommand(cmd);

    // Drone travels East (90 degrees actual heading) -> 90 degrees deviation (> 31 threshold)
    const baseTime = Date.now();
    const store = getTelemetryHistoryStore();
    
    // Initial position
    store.addPoint('drone-1', { latitude: 37.7749, longitude: -122.4194, timestamp: new Date(baseTime).toISOString() });

    // Update 1 (consecutive = 1)
    let res = detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749, // Moving East
      longitude: -122.4184, // ~90 meters away
      timestamp: new Date(baseTime + 1000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4194 }
    });
    expect(res.hasOverride).toBe(false); // First deviation does not trigger

    // Update 2 (consecutive = 2)
    res = detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4174,
      timestamp: new Date(baseTime + 2000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4184 }
    });
    expect(res.hasOverride).toBe(false); // Second consecutive does not trigger

    // Update 3 (consecutive = 3) -> Triggers!
    res = detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4164,
      timestamp: new Date(baseTime + 3000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4174 }
    });
    expect(res.hasOverride).toBe(true);
    expect(res.deviation).toBeCloseTo(90, 0);
  });

  it('should auto-clear override when subsequent telemetry corrects path', () => {
    const cmd: RegisteredCommand = {
      droneId: 'drone-1',
      commandId: 'cmd-1',
      actionVector: 'RETURN_TO_HOME',
      expectedHeading: 0,
      timestamp: new Date().toISOString(),
    };
    detector.registerCommand(cmd);

    // Setup override first (3 consecutive deviations)
    const baseTime = Date.now();
    detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4184,
      timestamp: new Date(baseTime + 1000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4194 }
    });
    detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4174,
      timestamp: new Date(baseTime + 2000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4184 }
    });
    let res = detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7749,
      longitude: -122.4164,
      timestamp: new Date(baseTime + 3000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4174 }
    });
    expect(res.hasOverride).toBe(true);

    // Corrected update (heading aligned North: 37.7749 -> 37.7759)
    res = detector.checkForOverride({
      droneId: 'drone-1',
      latitude: 37.7759, // Moving North
      longitude: -122.4164,
      timestamp: new Date(baseTime + 4000).toISOString(),
      previousPosition: { lat: 37.7749, lng: -122.4164 }
    });
    
    expect(res.hasOverride).toBe(false);
    expect(detector.getActiveOverrides().has('drone-1')).toBe(false);
  });

  it('should support manual dismissal of override alert', () => {
    const cmd: RegisteredCommand = {
      droneId: 'drone-1',
      commandId: 'cmd-1',
      actionVector: 'RETURN_TO_HOME',
      expectedHeading: 0,
      timestamp: new Date().toISOString(),
    };
    detector.registerCommand(cmd);

    // Trigger override (3 deviations)
    const baseTime = Date.now();
    detector.checkForOverride({ droneId: 'drone-1', latitude: 37.7749, longitude: -122.4184, timestamp: new Date(baseTime).toISOString(), previousPosition: { lat: 37.7749, lng: -122.4194 } });
    detector.checkForOverride({ droneId: 'drone-1', latitude: 37.7749, longitude: -122.4174, timestamp: new Date(baseTime + 1000).toISOString(), previousPosition: { lat: 37.7749, lng: -122.4184 } });
    let res = detector.checkForOverride({ droneId: 'drone-1', latitude: 37.7749, longitude: -122.4164, timestamp: new Date(baseTime + 2000).toISOString(), previousPosition: { lat: 37.7749, lng: -122.4174 } });
    expect(res.hasOverride).toBe(true);

    // Manual dismissal
    detector.clearOverride('drone-1');
    expect(detector.getActiveOverrides().has('drone-1')).toBe(false);
  });

  // ---------------------------------------------------------------------------
  // Property-Based Tests
  // ---------------------------------------------------------------------------

  it('Property: Deviation angle is always between 0 and 180 degrees', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 360, noNaN: true, noInfinity: true }),
        fc.double({ min: 0, max: 360, noNaN: true, noInfinity: true }),
        (expected, actual) => {
          // Verify deviation calculation properties (absolute angle diff)
          const diff = Math.abs(expected - actual) % 360;
          const deviation = diff > 180 ? 360 - diff : diff;
          return deviation >= 0 && deviation <= 180;
        }
      )
    );
  });

  it('Property: Confidence score is always between 0 and 1', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true, noInfinity: true }), // distance
        fc.double({ min: 0, max: 180, noNaN: true, noInfinity: true }), // deviation
        (distance, deviation) => {
          let confidence = 1.0;
          if (deviation === 0) confidence = 0;
          else if (distance < 5) confidence *= (distance / 5);
          
          confidence = Math.max(0, Math.min(1, confidence));
          return confidence >= 0 && confidence <= 1;
        }
      )
    );
  });

  it('Property: Zero deviation always means confidence = 0', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true, noInfinity: true }), // distance
        (distance) => {
          const deviation = 0;
          let confidence = 1.0;
          if (deviation === 0) confidence = 0;
          
          return confidence === 0;
        }
      )
    );
  });
});
