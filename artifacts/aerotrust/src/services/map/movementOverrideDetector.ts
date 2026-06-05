/**
 * MovementOverrideDetector - Detects when a drone's actual movement
 * deviates from its commanded expected path.
 */
import type {
  MovementOverrideDetector as IMovementOverrideDetector,
  RegisteredCommand,
  TelemetryUpdate,
  OverrideDetection,
  OverrideInfo,
} from '@/types/map';
import { MAP_CONSTANTS } from '@/types/map';
import { haversineDistance, calculateBearing, getTelemetryHistoryStore } from './telemetryHistoryStore';

export class MovementOverrideDetectorImpl implements IMovementOverrideDetector {
  private activeCommands = new Map<string, RegisteredCommand>();
  private activeOverrides = new Map<string, OverrideInfo>();
  private consecutiveDeviations = new Map<string, number>();

  registerCommand(command: RegisteredCommand): void {
    this.activeCommands.set(command.droneId, command);
    // Reset counters and any previous overrides for this drone on a new command
    this.consecutiveDeviations.set(command.droneId, 0);
  }

  checkForOverride(telemetry: TelemetryUpdate): OverrideDetection {
    const droneId = telemetry.droneId;
    const command = this.activeCommands.get(droneId);

    // If no command is registered, there is no expected heading, so no override detection
    if (!command) {
      return { hasOverride: false, droneId, confidence: 0 };
    }

    // Resolve previous position to calculate actual heading
    let prevPos = telemetry.previousPosition;
    if (!prevPos) {
      const store = getTelemetryHistoryStore();
      const trajectory = store.getTrajectory(droneId);
      if (trajectory.length >= 2) {
        const lastPoint = trajectory[trajectory.length - 2];
        prevPos = { lat: lastPoint.latitude, lng: lastPoint.longitude };
      }
    }

    // If we cannot determine a previous position, we cannot compute heading or check for override
    if (!prevPos) {
      return { hasOverride: false, droneId, confidence: 0 };
    }

    const currentPos = { lat: telemetry.latitude, lng: telemetry.longitude };

    // Calculate actual heading
    const actualHeading = calculateBearing(
      { latitude: prevPos.lat, longitude: prevPos.lng },
      { latitude: currentPos.lat, longitude: currentPos.lng }
    );

    // Determine expected heading
    let expectedHeading = command.expectedHeading;
    if (expectedHeading === undefined && command.targetLocation) {
      expectedHeading = calculateBearing(
        { latitude: prevPos.lat, longitude: prevPos.lng },
        { latitude: command.targetLocation.lat, longitude: command.targetLocation.lng }
      );
    }

    if (expectedHeading === undefined) {
      return { hasOverride: false, droneId, confidence: 0 };
    }

    // Calculate absolute deviation (0 to 180 degrees)
    const diff = Math.abs(expectedHeading - actualHeading) % 360;
    const deviation = diff > 180 ? 360 - diff : diff;

    // Calculate distance to evaluate data quality
    const distance = haversineDistance(
      { latitude: prevPos.lat, longitude: prevPos.lng },
      { latitude: currentPos.lat, longitude: currentPos.lng }
    );

    // Calculate confidence score (0 to 1)
    let confidence = 1.0;
    if (deviation === 0) {
      confidence = 0; // Zero deviation always means confidence = 0 (no override)
    } else if (distance < 5) {
      confidence *= (distance / 5); // Scale down confidence for very small distances (GPS noise)
    }
    confidence = Math.max(0, Math.min(1, confidence));

    // Threshold checks
    const thresholdMet =
      deviation >= MAP_CONSTANTS.DEVIATION_THRESHOLD_DEGREES &&
      confidence >= MAP_CONSTANTS.MIN_OVERRIDE_CONFIDENCE;

    let consecutive = this.consecutiveDeviations.get(droneId) || 0;

    if (thresholdMet) {
      consecutive++;
      this.consecutiveDeviations.set(droneId, consecutive);
    } else {
      consecutive = 0;
      this.consecutiveDeviations.set(droneId, 0);

      // Auto-clear override if subsequent telemetry shows correct heading
      if (deviation < MAP_CONSTANTS.DEVIATION_THRESHOLD_DEGREES) {
        this.activeOverrides.delete(droneId);
      }
    }

    // Confirm override only after 3 consecutive updates
    if (consecutive >= MAP_CONSTANTS.REQUIRED_CONSECUTIVE_DEVIATIONS) {
      this.activeOverrides.set(droneId, {
        droneId,
        detectedAt: new Date().toISOString(),
        expectedHeading,
        actualHeading,
        deviation,
        relatedCommandId: command.commandId,
      });
    }

    const hasOverride = this.activeOverrides.has(droneId);

    return {
      hasOverride,
      droneId,
      expectedHeading,
      actualHeading,
      deviation,
      confidence,
    };
  }

  getActiveOverrides(): Map<string, OverrideInfo> {
    return new Map(this.activeOverrides);
  }

  clearOverride(droneId: string): void {
    this.activeOverrides.delete(droneId);
    this.consecutiveDeviations.set(droneId, 0);
  }
}

// Singleton instance
let detectorInstance: MovementOverrideDetectorImpl | null = null;

export function getMovementOverrideDetector(): MovementOverrideDetectorImpl {
  if (!detectorInstance) {
    detectorInstance = new MovementOverrideDetectorImpl();
  }
  return detectorInstance;
}

export function resetMovementOverrideDetector(): void {
  detectorInstance = null;
}
