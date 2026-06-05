export interface TelemetryPoint {
  latitude: number;
  longitude: number;
  altitudeGps: number;
  accelX: number;
  accelY: number;
  accelZ: number;
  cryptoNonce: number;
  timestamp: Date;
}

const EARTH_RADIUS_M = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface KinematicValidationResult {
  isValidPhysics: boolean;
  anomalyScore: number;
  reason?: string;
}

export function validateKinematics(
  prev: TelemetryPoint,
  curr: TelemetryPoint,
  windCompensationFactor = 1.0
): KinematicValidationResult {
  const dtMs = curr.timestamp.getTime() - prev.timestamp.getTime();
  const dtS = Math.max(dtMs / 1000, 0.001);

  const measuredDistance = haversineDistance(
    prev.latitude, prev.longitude,
    curr.latitude, curr.longitude
  );

  const imuMagnitude = Math.sqrt(
    curr.accelX ** 2 + curr.accelY ** 2 + curr.accelZ ** 2
  );

  const maxPhysicalAccel = 30;
  const predictedDisplacement = 0.5 * Math.min(imuMagnitude, maxPhysicalAccel) * dtS * dtS;
  const prevImuMagnitude = Math.sqrt(
    prev.accelX ** 2 + prev.accelY ** 2 + prev.accelZ ** 2
  );
  const estimatedVelocity = prevImuMagnitude * dtS;
  const maxPossibleDisplacement = (estimatedVelocity + predictedDisplacement) * windCompensationFactor * 2.5;

  const maxSpeedMs = 30;
  const absoluteMaxDisplacement = maxSpeedMs * dtS * windCompensationFactor;

  const threshold = Math.max(maxPossibleDisplacement, absoluteMaxDisplacement, 5);

  if (measuredDistance > threshold) {
    const anomalyScore = Math.min(measuredDistance / (threshold * 2), 1.0);
    return {
      isValidPhysics: false,
      anomalyScore,
      reason: `Position jump ${measuredDistance.toFixed(1)}m exceeds threshold ${threshold.toFixed(1)}m`,
    };
  }

  const nonceValid = curr.cryptoNonce > prev.cryptoNonce;
  if (!nonceValid) {
    return {
      isValidPhysics: false,
      anomalyScore: 0.9,
      reason: `Non-sequential nonce: ${curr.cryptoNonce} <= ${prev.cryptoNonce}`,
    };
  }

  const nonceDelta = curr.cryptoNonce - prev.cryptoNonce;
  if (nonceDelta > 1000) {
    return {
      isValidPhysics: false,
      anomalyScore: 0.7,
      reason: `Nonce gap too large: ${nonceDelta}`,
    };
  }

  const anomalyScore = Math.min(measuredDistance / threshold, 0.3);
  return { isValidPhysics: true, anomalyScore };
}
