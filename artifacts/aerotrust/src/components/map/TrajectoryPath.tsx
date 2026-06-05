import React, { useMemo } from 'react';
import { Polyline } from 'react-leaflet';
import type { TrajectoryPoint } from '@/types/map';

export interface TrajectoryPathProps {
  droneId: string;
  positions: TrajectoryPoint[];
  color?: string;
  width?: number;
  maxAge?: number; // in seconds
  showDeviations?: boolean;
}

// Perpendicular distance calculation for Douglas-Peucker simplification
const getPerpendicularDistance = (
  pt: TrajectoryPoint,
  start: TrajectoryPoint,
  end: TrajectoryPoint
): number => {
  const x = pt.longitude;
  const y = pt.latitude;
  const x1 = start.longitude;
  const y1 = start.latitude;
  const x2 = end.longitude;
  const y2 = end.latitude;

  const numerator = Math.abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1);
  const denominator = Math.sqrt(Math.pow(y2 - y1, 2) + Math.pow(x2 - x1, 2));
  return denominator === 0 ? 0 : numerator / denominator;
};

// Pure Douglas-Peucker implementation
export function simplifyPath(
  points: TrajectoryPoint[],
  tolerance = 0.00005
): TrajectoryPoint[] {
  if (points.length <= 2) return points;

  let maxDistance = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const dist = getPerpendicularDistance(points[i], points[0], points[end]);
    if (dist > maxDistance) {
      index = i;
      maxDistance = dist;
    }
  }

  if (maxDistance > tolerance) {
    const results1 = simplifyPath(points.slice(0, index + 1), tolerance);
    const results2 = simplifyPath(points.slice(index), tolerance);
    return results1.slice(0, results1.length - 1).concat(results2);
  } else {
    return [points[0], points[end]];
  }
}

export const TrajectoryPath: React.FC<TrajectoryPathProps> = ({
  positions,
  color = 'hsl(var(--primary))',
  width = 2.5,
  maxAge,
  showDeviations = true,
}) => {
  // Filter points by age and simplify using Douglas-Peucker
  const processedPoints = useMemo(() => {
    if (!positions || positions.length === 0) return [];

    let filtered = positions;
    if (maxAge !== undefined) {
      const cutoff = Date.now() - maxAge * 1000;
      filtered = positions.filter(
        (p) => new Date(p.timestamp).getTime() >= cutoff
      );
    }

    // Apply Douglas-Peucker if there are more than 100 points
    if (filtered.length > 100) {
      return simplifyPath(filtered, 0.00005);
    }
    return filtered;
  }, [positions, maxAge]);

  // Render individual segments to achieve gradient fading and deviation coloring
  const segments = useMemo(() => {
    if (processedPoints.length < 2) return [];

    const result = [];
    const totalPoints = processedPoints.length;

    for (let i = 0; i < totalPoints - 1; i++) {
      const startPt = processedPoints[i];
      const endPt = processedPoints[i + 1];

      // Calculate opacity: older points are more transparent (gradient fade)
      const baseOpacity = 0.2 + 0.8 * (i / (totalPoints - 1));

      // Determine if this segment is a deviation
      // We consider it a deviation if the endpoint or startpoint is flagged as deviation
      const isDeviation = showDeviations && (startPt.isDeviation || endPt.isDeviation);

      // Distinct styling for deviations
      const segmentColor = isDeviation ? '#f59e0b' : color; // Amber color for deviation
      const segmentDashArray = isDeviation ? '5, 5' : undefined;
      const segmentWidth = isDeviation ? width + 1 : width;

      result.push({
        id: `${i}-${startPt.timestamp}`,
        positions: [
          [startPt.latitude, startPt.longitude] as [number, number],
          [endPt.latitude, endPt.longitude] as [number, number],
        ],
        color: segmentColor,
        opacity: baseOpacity,
        dashArray: segmentDashArray,
        weight: segmentWidth,
      });
    }

    return result;
  }, [processedPoints, color, width, showDeviations]);

  if (segments.length === 0) return null;

  return (
    <>
      {segments.map((seg) => (
        <Polyline
          key={seg.id}
          positions={seg.positions}
          pathOptions={{
            color: seg.color,
            opacity: seg.opacity,
            dashArray: seg.dashArray,
            weight: seg.weight,
            lineJoin: 'round',
            lineCap: 'round',
          }}
        />
      ))}
    </>
  );
};
