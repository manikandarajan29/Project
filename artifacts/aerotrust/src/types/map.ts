/**
 * Type definitions for Live Interactive Map feature
 * Based on design document specifications
 */

import type { LatLng, LatLngBounds } from 'leaflet';

// ============================================================================
// Map Style and Theme Types
// ============================================================================

export type MapStyleTheme = 'light' | 'dark' | 'satellite' | 'tactical';

// ============================================================================
// Position and Coordinate Types
// ============================================================================

export interface Position {
  latitude: number;
  longitude: number;
}

export interface TrajectoryPoint {
  latitude: number;
  longitude: number;
  altitude?: number | null;
  timestamp: string;
  isDeviation?: boolean; // True if this point deviates from commanded path
}

// ============================================================================
// Drone Data Types
// ============================================================================

export type SafetyStatus = 'VALID' | 'ANOMALY' | 'DISCONNECTED' | 'MESH_FALLBACK';

export type ActionVector = 
  | 'RETURN_TO_HOME' 
  | 'TERMINATE_FLIGHT' 
  | 'LOITER' 
  | 'EMERGENCY_LAND';

export interface ActiveCommand {
  commandId: string;
  actionVector: ActionVector;
  targetLocation?: { lat: number; lng: number } | null;
  timestamp: string;
}

export interface DronePositionData {
  droneId: string;
  latitude: number;
  longitude: number;
  altitude?: number | null;
  heading?: number | null; // Compass heading in degrees (0-360)
  speed?: number | null; // Ground speed in m/s
  safetyStatus: SafetyStatus;
  anomalyScore?: number | null;
  lastSeen: string;
  activeCommand?: ActiveCommand | null;
  hasOverride?: boolean; // Movement override detected
}

export interface DroneMapState {
  droneId: string;
  currentPosition: {
    latitude: number;
    longitude: number;
    altitude?: number | null;
  };
  heading?: number | null; // Compass heading (0-360)
  speed?: number | null; // m/s
  safetyStatus: SafetyStatus;
  anomalyScore?: number | null;
  trajectory: TrajectoryPoint[];
  activeCommand?: ActiveCommand | null;
  overrideDetected?: OverrideInfo | null;
  lastUpdate: string;
  isSelected: boolean;
}

// ============================================================================
// Map State Types
// ============================================================================

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface VisibleLayers {
  markers: boolean;
  trajectories: boolean;
  labels: boolean;
  grid: boolean;
}

export interface MapState {
  center: {
    lat: number;
    lng: number;
  };
  zoom: number; // 1-20
  bounds: MapBounds;
  style: MapStyleTheme;
  drones: Map<string, DroneMapState>;
  selectedDroneId: string | null;
  followingDroneId: string | null;
  visibleLayers: VisibleLayers;
}

// ============================================================================
// Override Detection Types
// ============================================================================

export interface RegisteredCommand {
  droneId: string;
  commandId: string;
  actionVector: string;
  targetLocation?: { lat: number; lng: number };
  expectedHeading?: number; // Expected compass heading
  timestamp: string;
}

export interface TelemetryUpdate {
  droneId: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  previousPosition?: { lat: number; lng: number };
}

export interface OverrideDetection {
  hasOverride: boolean;
  droneId: string;
  expectedHeading?: number;
  actualHeading?: number;
  deviation?: number; // Degrees of deviation
  confidence: number; // 0-1 confidence score
}

export interface OverrideInfo {
  droneId: string;
  detectedAt: string;
  expectedHeading: number;
  actualHeading: number;
  deviation: number;
  relatedCommandId?: string;
}

// ============================================================================
// Component Props Types
// ============================================================================

export interface InteractiveMapProps {
  /** Initial map center coordinates */
  center?: { lat: number; lng: number };
  /** Initial zoom level (1-20) */
  zoom?: number;
  /** Map style theme (light, dark, satellite, tactical) */
  mapStyle?: MapStyleTheme;
  /** Whether to show map controls (zoom, layers, etc.) */
  showControls?: boolean;
  /** Whether to show the legend */
  showLegend?: boolean;
  /** Callback when a drone is selected */
  onDroneSelect?: (droneId: string) => void;
  /** Callback when map bounds change */
  onBoundsChange?: (bounds: MapBounds) => void;
}

export interface DroneMarkerProps {
  /** Drone position data */
  drone: DronePositionData;
  /** Whether this drone is currently selected */
  isSelected?: boolean;
  /** Whether to show the trajectory path */
  showTrajectory?: boolean;
  /** Callback when marker is clicked */
  onClick?: (droneId: string) => void;
  /** Callback when marker is hovered */
  onHover?: (droneId: string | null) => void;
}

export interface TrajectoryPathProps {
  /** Drone ID this trajectory belongs to */
  droneId: string;
  /** Array of position points forming the path */
  positions: TrajectoryPoint[];
  /** Path color (derived from drone status) */
  color?: string;
  /** Path line width in pixels */
  width?: number;
  /** Maximum age of points to display (in seconds) */
  maxAge?: number;
  /** Whether to show deviation indicators */
  showDeviations?: boolean;
}

export interface MapControlsProps {
  /** Current map zoom level */
  zoom: number;
  /** Current map center */
  center: { lat: number; lng: number };
  /** Current map style */
  mapStyle: MapStyleTheme;
  /** Callback to change zoom */
  onZoomChange: (zoom: number) => void;
  /** Callback to change center */
  onCenterChange: (center: { lat: number; lng: number }) => void;
  /** Callback to change map style */
  onStyleChange: (style: MapStyleTheme) => void;
  /** Callback to fit all drones in view */
  onFitAllDrones: () => void;
  /** Callback to follow selected drone */
  onFollowDrone: (droneId: string | null) => void;
}

// ============================================================================
// Service Interface Types
// ============================================================================

export interface TelemetryHistoryStore {
  /** Store telemetry point for a drone */
  addPoint(droneId: string, point: TrajectoryPoint): void;
  
  /** Get trajectory for a drone */
  getTrajectory(droneId: string, maxAge?: number): TrajectoryPoint[];
  
  /** Calculate heading between two points */
  calculateHeading(from: Position, to: Position): number;
  
  /** Calculate distance between two points (meters) */
  calculateDistance(from: Position, to: Position): number;
  
  /** Prune old points */
  pruneOldPoints(maxAge: number): void;
  
  /** Clear all history for a drone */
  clear(droneId: string): void;
}

export interface MovementOverrideDetector {
  /** Register a command with expected movement */
  registerCommand(command: RegisteredCommand): void;
  
  /** Check if telemetry update indicates override */
  checkForOverride(telemetry: TelemetryUpdate): OverrideDetection;
  
  /** Get active overrides */
  getActiveOverrides(): Map<string, OverrideInfo>;
  
  /** Clear override for a drone */
  clearOverride(droneId: string): void;
}

// ============================================================================
// Validation Constants
// ============================================================================

export const MAP_CONSTANTS = {
  /** Minimum zoom level */
  MIN_ZOOM: 1,
  /** Maximum zoom level */
  MAX_ZOOM: 20,
  /** Default zoom level */
  DEFAULT_ZOOM: 10,
  /** Default center coordinates (San Francisco center) */
  DEFAULT_CENTER: { lat: 37.7749, lng: -122.4194 },
  /** Maximum trajectory points per drone */
  MAX_TRAJECTORY_POINTS: 500,
  /** Maximum trajectory age in milliseconds (1 hour) */
  MAX_TRAJECTORY_AGE_MS: 60 * 60 * 1000,
  /** Minimum distance between trajectory points (meters) */
  MIN_TRAJECTORY_DISTANCE: 2,
  /** Disconnected threshold in milliseconds (30 seconds) */
  DISCONNECTED_THRESHOLD_MS: 30 * 1000,
  /** Deviation threshold in degrees for override detection */
  DEVIATION_THRESHOLD_DEGREES: 31,
  /** Minimum confidence score for override detection */
  MIN_OVERRIDE_CONFIDENCE: 0.8,
  /** Number of consecutive deviations required for override confirmation */
  REQUIRED_CONSECUTIVE_DEVIATIONS: 3,
  /** Maximum drones before enabling clustering */
  CLUSTERING_THRESHOLD: 500,
  /** Maximum drones in map state */
  MAX_DRONES: 10000,
  /** Target frame rate for animations */
  TARGET_FPS: 60,
  /** Update throttle in milliseconds */
  UPDATE_THROTTLE_MS: 16, // ~60fps
} as const;

// ============================================================================
// Coordinate Validation
// ============================================================================

export const isValidLatitude = (lat: number): boolean => {
  return typeof lat === 'number' && !isNaN(lat) && lat >= -90 && lat <= 90;
};

export const isValidLongitude = (lng: number): boolean => {
  return typeof lng === 'number' && !isNaN(lng) && lng >= -180 && lng <= 180;
};

export const isValidAltitude = (alt: number | null | undefined): boolean => {
  if (alt === null || alt === undefined) return true;
  return typeof alt === 'number' && !isNaN(alt) && alt >= 0;
};

export const isValidHeading = (heading: number | null | undefined): boolean => {
  if (heading === null || heading === undefined) return true;
  return typeof heading === 'number' && !isNaN(heading) && heading >= 0 && heading <= 360;
};

export const isValidAnomalyScore = (score: number | null | undefined): boolean => {
  if (score === null || score === undefined) return true;
  return typeof score === 'number' && !isNaN(score) && score >= 0 && score <= 1;
};

export const isValidCoordinates = (lat: number, lng: number): boolean => {
  return isValidLatitude(lat) && isValidLongitude(lng);
};
