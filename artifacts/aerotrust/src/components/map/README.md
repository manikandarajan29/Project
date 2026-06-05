# Live Interactive Map Components

This directory contains the React components for the Live Interactive Map feature.

## Setup Complete

### Dependencies Installed
- ✅ leaflet ^1.9.4
- ✅ react-leaflet ^4.2.1
- ✅ @turf/turf ^6.5.0
- ✅ leaflet.markercluster ^1.5.3
- ✅ leaflet-rotatedmarker ^0.2.0
- ✅ leaflet.motion ^0.3.2

### Dev Dependencies Installed
- ✅ @types/leaflet
- ✅ @types/geojson

### Directory Structure Created
```
src/
├── components/map/     # Map UI components
├── services/map/       # Map business logic services
└── types/map.ts        # TypeScript type definitions
```

### TypeScript Configuration
The following path aliases have been configured in `tsconfig.json`:
- `@/components/map` → `./src/components/map`
- `@/services/map` → `./src/services/map`
- `@/types/map` → `./src/types/map`

## Required CSS Import

To use Leaflet components, you must import the Leaflet CSS in your application entry point or main component:

```typescript
// Add to src/main.tsx or src/App.tsx
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
```

## Next Steps

1. Implement core components:
   - `InteractiveMap.tsx` - Main map container
   - `DroneMarker.tsx` - Individual drone markers
   - `TrajectoryPath.tsx` - Drone trajectory visualization
   - `MapControls.tsx` - Map control UI

2. Implement services:
   - `telemetryHistoryStore.ts` - Manage trajectory history
   - `movementOverrideDetector.ts` - Detect movement deviations
   - `geoCalculations.ts` - Haversine and bearing calculations

3. Integrate with existing WebSocket telemetry stream
4. Connect to React Query API client for fleet data

## Component Props

See `src/types/map.ts` for complete type definitions including:
- `InteractiveMapProps`
- `DroneMarkerProps`
- `TrajectoryPathProps`
- `MapControlsProps`

## Validation

All coordinate validation utilities are available in `src/types/map.ts`:
- `isValidLatitude(lat)` - Validates latitude (-90 to 90)
- `isValidLongitude(lng)` - Validates longitude (-180 to 180)
- `isValidCoordinates(lat, lng)` - Validates both coordinates
- `isValidAltitude(alt)` - Validates altitude (>= 0)
- `isValidHeading(heading)` - Validates heading (0-360)
- `isValidAnomalyScore(score)` - Validates anomaly score (0-1)

## Constants

Map constants are defined in `MAP_CONSTANTS` in `src/types/map.ts`:
- Zoom levels (1-20)
- Default center and zoom
- Trajectory limits (500 points max)
- Deviation thresholds (31 degrees)
- Performance thresholds (500 drones for clustering)
