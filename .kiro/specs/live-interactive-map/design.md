# Design Document: Live Interactive Map

## Overview

The Live Interactive Map feature transforms the AeroTrust dashboard from displaying a mock grid-based visualization to showing real-time drone positions and movements on an actual geographical map using industry-standard mapping libraries (Mapbox, Leaflet, or Google Maps). The feature provides operators with real-time situational awareness by visualizing drone positions, movement trajectories, command execution, and anomaly detection directly on geographical coordinates. The map integrates seamlessly with the existing WebSocket telemetry stream and React Query API client to display live updates as drones move, detect movement overrides when commanded paths diverge from actual paths, and provide rich interactive controls for monitoring fleet operations.

## Architecture

The feature follows a layered architecture that integrates with existing AeroTrust infrastructure:

```mermaid
graph TD
    A[Dashboard Page Component] --> B[InteractiveMap Component]
    B --> C[Map Provider Layer]
    C --> D[Leaflet/Mapbox/Google Maps]
    
    B --> E[DroneMarker Components]
    B --> F[TrajectoryPath Components]
    B --> G[Map Controls]
    
    H[WebSocket Hook] --> I[Telemetry Store]
    I --> B
    
    J[React Query API] --> K[Fleet Status API]
    K --> B
    
    L[Command API] --> M[Movement Tracking Service]
    M --> B
    
    E --> N[Marker Popup/Tooltip]
    
    style B fill:#1a365d,stroke:#3182ce,stroke-width:3px
    style C fill:#2d3748,stroke:#4299e1
    style I fill:#2d3748,stroke:#4299e1
    style M fill:#2d3748,stroke:#4299e1
```

### Component Hierarchy

```mermaid
graph LR
    A[DashboardPage] --> B[InteractiveMap]
    B --> C[MapContainer]
    B --> D[DroneMarkerLayer]
    B --> E[TrajectoryLayer]
    B --> F[MapControls]
    B --> G[MapLegend]
    
    D --> H[DroneMarker n]
    E --> I[TrajectoryPath n]
    H --> J[DronePopup]
    
    style A fill:#1a1a2e
    style B fill:#16213e,stroke:#0f3460,stroke-width:2px
    style C fill:#0f3460
    style D fill:#0f3460
    style E fill:#0f3460
```

## Data Flow

```mermaid
sequenceDiagram
    participant WS as WebSocket
    participant Store as Telemetry Store
    participant Map as Interactive Map
    participant Marker as Drone Markers
    participant Trajectory as Trajectory Paths
    participant Detector as Override Detector
    
    WS->>Store: TELEMETRY_UPDATE event
    Store->>Store: Update position history
    Store->>Map: Notify state change
    Map->>Marker: Update drone position
    Map->>Trajectory: Add point to path
    
    WS->>Store: COMMAND_OVERRIDE event
    Store->>Detector: Expected movement vector
    Detector->>Detector: Compare actual vs expected
    Detector->>Marker: Highlight anomaly
    Detector->>Trajectory: Show deviation path
```

## Components and Interfaces

### Component 1: InteractiveMap

**Purpose**: Main container component that orchestrates the map rendering, data integration, and real-time updates.

**Interface**:
```typescript
interface InteractiveMapProps {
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

interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

type MapStyleTheme = 'light' | 'dark' | 'satellite' | 'tactical';
```

**Responsibilities**:
- Initialize and configure the map provider (Leaflet/Mapbox/Google Maps)
- Subscribe to WebSocket telemetry updates via useWebsocket hook
- Fetch fleet status data via React Query useGetFleetStatus hook
- Manage map state (zoom, center, bounds)
- Coordinate drone markers and trajectory rendering
- Handle user interactions (pan, zoom, click)

### Component 2: DroneMarker

**Purpose**: Renders individual drone markers on the map with visual indicators for status and handles popup/tooltip display.

**Interface**:
```typescript
interface DroneMarkerProps {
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

interface DronePositionData {
  droneId: string;
  latitude: number;
  longitude: number;
  altitude?: number | null;
  heading?: number | null; // Compass heading in degrees
  speed?: number | null; // Ground speed in m/s
  safetyStatus: 'VALID' | 'ANOMALY' | 'DISCONNECTED' | 'MESH_FALLBACK';
  anomalyScore?: number | null;
  lastSeen: string;
  activeCommand?: ActiveCommand | null;
  hasOverride?: boolean; // Movement override detected
}

interface ActiveCommand {
  commandId: string;
  actionVector: 'RETURN_TO_HOME' | 'TERMINATE_FLIGHT' | 'LOITER' | 'EMERGENCY_LAND';
  targetLocation?: { lat: number; lng: number } | null;
  timestamp: string;
}
```

**Responsibilities**:
- Render marker icon based on drone status (color, animation)
- Show directional indicator based on heading
- Display popup with drone details on click
- Show tooltip with basic info on hover
- Animate marker position when coordinates update
- Highlight marker when movement override detected

**Visual States**:
- **VALID**: Blue/cyan marker with steady glow
- **ANOMALY**: Red marker with pulsing animation
- **DISCONNECTED**: Gray marker with dashed border
- **MESH_FALLBACK**: Orange marker with network icon
- **OVERRIDE DETECTED**: Yellow/amber border with warning icon

### Component 3: TrajectoryPath

**Purpose**: Renders historical movement paths for drones showing where they've traveled.

**Interface**:
```typescript
interface TrajectoryPathProps {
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

interface TrajectoryPoint {
  latitude: number;
  longitude: number;
  altitude?: number | null;
  timestamp: string;
  isDeviation?: boolean; // True if this point deviates from commanded path
}
```

**Responsibilities**:
- Render polyline/path connecting historical positions
- Fade older path segments (gradient from recent to old)
- Highlight deviation segments when override detected
- Auto-prune points older than maxAge
- Animate new segments as they're added
- Support different line styles for different statuses

### Component 4: MapControls

**Purpose**: Provides user interface controls for map interaction and display customization.

**Interface**:
```typescript
interface MapControlsProps {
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
```

**Responsibilities**:
- Zoom in/out buttons
- Map style selector (tactical/satellite/street)
- Fit all drones button
- Follow drone toggle
- Layer visibility toggles (trajectories, markers, labels)
- Search/filter drones

### Component 5: MovementOverrideDetector

**Purpose**: Service that detects when a drone's actual movement deviates from commanded movement direction.

**Interface**:
```typescript
interface MovementOverrideDetector {
  /** Register a command with expected movement */
  registerCommand(command: RegisteredCommand): void;
  
  /** Check if telemetry update indicates override */
  checkForOverride(telemetry: TelemetryUpdate): OverrideDetection;
  
  /** Get active overrides */
  getActiveOverrides(): Map<string, OverrideInfo>;
  
  /** Clear override for a drone */
  clearOverride(droneId: string): void;
}

interface RegisteredCommand {
  droneId: string;
  commandId: string;
  actionVector: string;
  targetLocation?: { lat: number; lng: number };
  expectedHeading?: number; // Expected compass heading
  timestamp: string;
}

interface TelemetryUpdate {
  droneId: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  previousPosition?: { lat: number; lng: number };
}

interface OverrideDetection {
  hasOverride: boolean;
  droneId: string;
  expectedHeading?: number;
  actualHeading?: number;
  deviation?: number; // Degrees of deviation
  confidence: number; // 0-1 confidence score
}

interface OverrideInfo {
  droneId: string;
  detectedAt: string;
  expectedHeading: number;
  actualHeading: number;
  deviation: number;
  relatedCommandId?: string;
}
```

**Responsibilities**:
- Track active commands and their expected movement vectors
- Calculate actual movement heading from position changes
- Compare expected vs actual headings
- Determine if deviation exceeds threshold (e.g., >30 degrees)
- Maintain state of active overrides
- Provide confidence scoring for detections

## Data Models

### Model 1: DroneMapState

```typescript
interface DroneMapState {
  droneId: string;
  currentPosition: {
    latitude: number;
    longitude: number;
    altitude?: number | null;
  };
  heading?: number | null; // Compass heading (0-360)
  speed?: number | null; // m/s
  safetyStatus: 'VALID' | 'ANOMALY' | 'DISCONNECTED' | 'MESH_FALLBACK';
  anomalyScore?: number | null;
  trajectory: TrajectoryPoint[];
  activeCommand?: ActiveCommand | null;
  overrideDetected?: OverrideInfo | null;
  lastUpdate: string;
  isSelected: boolean;
}
```

**Validation Rules**:
- latitude must be between -90 and 90
- longitude must be between -180 and 180
- altitude must be >= 0 if present
- heading must be between 0 and 360 if present
- speed must be >= 0 if present
- anomalyScore must be between 0 and 1 if present
- trajectory array max length of 500 points (performance limit)

### Model 2: MapState

```typescript
interface MapState {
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
  visibleLayers: {
    markers: boolean;
    trajectories: boolean;
    labels: boolean;
    grid: boolean;
  };
}
```

**Validation Rules**:
- zoom must be between 1 and 20
- center.lat must be between -90 and 90
- center.lng must be between -180 and 180
- drones map must not exceed 10,000 entries (scaling limit)
- selectedDroneId must exist in drones map if not null
- followingDroneId must exist in drones map if not null

### Model 3: TelemetryHistoryStore

```typescript
interface TelemetryHistoryStore {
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

interface Position {
  latitude: number;
  longitude: number;
}
```

**Validation Rules**:
- Maximum 500 points per drone trajectory
- Auto-prune points older than 1 hour
- Minimum 10 meters distance between stored points (deduplicate)
- Store timestamps in ISO 8601 format

## Sequence Diagrams

### Real-Time Position Update Flow

```mermaid
sequenceDiagram
    participant WS as WebSocket
    participant Hook as useWebsocket
    participant History as TelemetryHistory
    participant Map as InteractiveMap
    participant Marker as DroneMarker
    participant Path as TrajectoryPath
    
    WS->>Hook: TELEMETRY_UPDATE message
    Hook->>History: Add telemetry point
    History->>History: Calculate heading from prev position
    History->>Map: Notify update (droneId, position, heading)
    
    Map->>Marker: Update position prop
    Marker->>Marker: Animate to new position
    
    Map->>Path: Add new trajectory point
    Path->>Path: Render updated polyline
    
    Note over Marker,Path: Visual update complete (~16ms)
```

### Command-Driven Movement with Override Detection

```mermaid
sequenceDiagram
    participant User as Operator
    participant UI as Command UI
    participant API as Command API
    participant Detector as Override Detector
    participant WS as WebSocket
    participant Map as Interactive Map
    
    User->>UI: Issue movement command
    UI->>API: POST /api/commands (RETURN_TO_HOME)
    API-->>UI: CommandResult
    UI->>Detector: Register expected movement
    Detector->>Detector: Store command + expected heading
    
    WS->>Map: TELEMETRY_UPDATE (new position)
    Map->>Detector: Check for override
    Detector->>Detector: Calculate actual heading
    Detector->>Detector: Compare: expected 180°, actual 45°
    Detector->>Detector: Deviation = 135° (OVERRIDE!)
    Detector-->>Map: Override detected
    
    Map->>Map: Highlight drone marker (yellow border)
    Map->>Map: Show deviation indicator on path
    
    Note over Map: Operator sees visual alert
```

### Map Initialization and Data Loading

```mermaid
sequenceDiagram
    participant Page as Dashboard Page
    participant Map as Interactive Map
    participant MapLib as Map Library
    participant Query as React Query
    participant WS as WebSocket Hook
    
    Page->>Map: Mount component
    Map->>MapLib: Initialize map (center, zoom, style)
    MapLib-->>Map: Map instance ready
    
    par Fetch initial data
        Map->>Query: useGetFleetStatus()
        Query-->>Map: FleetAssetStatus[]
    and Subscribe to updates
        Map->>WS: Subscribe to telemetry
        WS-->>Map: Connection established
    end
    
    Map->>Map: Render initial drone markers
    Map->>Map: Start animation loop
    
    WS->>Map: FLEET_SNAPSHOT
    Map->>Map: Update all drone positions
    
    Note over Map: Ready for real-time updates
```

## Error Handling

### Error Scenario 1: Map Library Initialization Failure

**Condition**: Map provider (Leaflet/Mapbox) fails to initialize due to missing API key, network error, or library load failure

**Response**: 
- Display fallback error UI in map container
- Show error message: "Map unavailable - using fallback mode"
- Render simplified grid view (current mock map) as fallback
- Log error to console with details
- Emit error event for monitoring

**Recovery**: 
- Retry initialization after 5 seconds (max 3 attempts)
- If all retries fail, persist fallback mode for session
- Show "Retry" button in error UI for manual retry

### Error Scenario 2: Invalid Telemetry Coordinates

**Condition**: Received telemetry with invalid lat/lng (NaN, out of range, null)

**Response**:
- Validate coordinates before processing
- Log warning with droneId and invalid data
- Skip marker update for that telemetry point
- Keep drone at last valid position
- Show "stale data" indicator on marker (gray outline)

**Recovery**:
- Wait for next valid telemetry update
- If no valid update for 30 seconds, mark drone as DISCONNECTED
- Remove stale indicator when valid coordinates received

### Error Scenario 3: WebSocket Connection Loss

**Condition**: WebSocket connection drops or times out

**Response**:
- Display connection status indicator (red dot) in map legend
- Freeze all marker animations
- Show "Live Updates Paused" banner
- Mark all drones with "last seen" timestamps
- Continue showing last known positions

**Recovery**:
- useWebsocket hook auto-reconnects (3 second delay)
- On reconnection, request FLEET_SNAPSHOT to resync
- Resume animations and remove banner
- Update connection indicator (green dot)

### Error Scenario 4: Performance Degradation (Too Many Drones)

**Condition**: Number of active drones exceeds performance threshold (>500 drones)

**Response**:
- Display performance warning notification
- Automatically disable trajectory rendering
- Implement marker clustering for dense areas
- Reduce update frequency from 60fps to 30fps
- Show simplified marker icons (no glow effects)

**Recovery**:
- Monitor drone count continuously
- Re-enable features when count drops below threshold
- Allow user to manually override performance mode
- Provide "Performance Settings" control panel

### Error Scenario 5: Override Detection False Positive

**Condition**: Movement override detector incorrectly flags normal movement as override

**Response**:
- Apply confidence threshold (only alert if confidence >0.8)
- Require multiple consecutive deviating positions (3+)
- Provide "Dismiss Override Alert" button on marker
- Log dismissal for ML training data

**Recovery**:
- Clear override state when dismissed by operator
- Auto-clear override if subsequent telemetry shows correct heading
- Adjust detection sensitivity based on dismissal rate
- Learn from false positives to improve algorithm

## Testing Strategy

### Unit Testing Approach

**Test Coverage Goals**: >85% code coverage for all utility functions and services

**Key Test Suites**:

1. **Coordinate Calculations**
   - Test heading calculation with known coordinate pairs
   - Test distance calculation against haversine formula
   - Test coordinate validation (bounds checking)
   - Test edge cases (poles, antimeridian crossing)

2. **Override Detection Logic**
   - Test expected vs actual heading comparison
   - Test deviation threshold triggers
   - Test confidence scoring algorithm
   - Test command registration and expiry

3. **Telemetry History Store**
   - Test point addition and retrieval
   - Test trajectory pruning (age and count limits)
   - Test deduplication logic
   - Test concurrent access patterns

4. **Component Rendering**
   - Test DroneMarker renders correct icon/color per status
   - Test TrajectoryPath renders polyline with correct points
   - Test MapControls button interactions
   - Test conditional rendering based on props

**Testing Libraries**: Jest, React Testing Library

### Property-Based Testing Approach

**Property Test Library**: fast-check (TypeScript/JavaScript property testing)

**Properties to Test**:

1. **Coordinate Invariants**
   - Property: For any valid lat/lng pair, validation returns true
   - Property: For any heading calculation, result is 0-360
   - Property: Distance between same point is always 0
   - Property: Distance(A→B) equals Distance(B→A)

2. **Trajectory Management**
   - Property: Adding N points never exceeds max capacity (500)
   - Property: Pruning old points maintains chronological order
   - Property: Deduplication preserves first occurrence of duplicate

3. **Map State Consistency**
   - Property: Selected drone ID always exists in drones map (if not null)
   - Property: Zoom level always stays within bounds [1, 20]
   - Property: Map bounds always contain map center point

4. **Override Detection**
   - Property: Deviation angle is always 0-180 degrees
   - Property: Confidence score is always 0-1
   - Property: Zero deviation always means confidence = 0

### Integration Testing Approach

**Test Scenarios**:

1. **End-to-End Position Update**
   - Mock WebSocket sends TELEMETRY_UPDATE
   - Verify marker updates position on map
   - Verify trajectory path adds new segment
   - Verify heading indicator rotates

2. **Command Flow with Override**
   - Mock command submission
   - Mock telemetry with deviating position
   - Verify override alert appears on marker
   - Verify trajectory shows deviation segment

3. **Map Provider Integration**
   - Test map initializes with correct center/zoom
   - Test markers add to map instance correctly
   - Test paths render on map layer
   - Test controls interact with map API

4. **Performance Under Load**
   - Simulate 100+ drones with rapid updates
   - Measure frame rate (should maintain >30fps)
   - Verify memory doesn't leak over 5 minutes
   - Verify clustering activates at threshold

**Testing Tools**: Playwright (E2E), Mock Service Worker (API mocking)

## Performance Considerations

### Optimization Strategies

1. **Marker Clustering**
   - Group nearby markers when zoomed out
   - Cluster threshold: >5 drones within 50px radius
   - Show cluster count badge
   - Expand cluster on click or zoom

2. **Virtual Rendering**
   - Only render markers within visible map bounds
   - Cull markers outside viewport
   - Lazy load trajectory paths on demand
   - Expected improvement: 50-70% reduction in DOM nodes

3. **Trajectory Throttling**
   - Limit trajectory points to 100 most recent per drone
   - Simplify path using Douglas-Peucker algorithm
   - Update trajectories at 10Hz (not 60Hz)
   - Cache simplified paths in memory

4. **Animation Performance**
   - Use CSS transforms for marker movement (GPU-accelerated)
   - RequestAnimationFrame for smooth updates
   - Throttle WebSocket updates to 60Hz max
   - Batch multiple marker updates into single render

5. **Data Structure Optimization**
   - Use Map instead of Object for drone lookups (O(1))
   - Index drones by spatial grid for proximity queries
   - Prune telemetry history every 30 seconds
   - Lazy load map tiles progressively

### Performance Budgets

- **Initial Load**: <2s to interactive map
- **Update Latency**: <100ms from telemetry to visual update
- **Frame Rate**: Maintain 30fps minimum with 500 drones
- **Memory**: <500MB heap size with 1000 drones active
- **Bundle Size**: <300KB for map components (gzipped)

## Security Considerations

### Security Requirements

1. **API Key Protection**
   - Store map API keys (Mapbox/Google) in environment variables
   - Never expose keys in client-side code
   - Use domain restrictions on map API keys
   - Rotate keys quarterly

2. **Data Sanitization**
   - Validate all incoming telemetry data
   - Sanitize drone IDs before rendering (XSS prevention)
   - Validate coordinate ranges before map operations
   - Escape user-generated labels/notes

3. **Access Control**
   - Respect existing AeroTrust authentication
   - Map features inherit user role permissions
   - Sensitive commands require elevated privileges
   - Audit log all override dismissals

4. **Rate Limiting**
   - Throttle map API calls to prevent quota exhaustion
   - Cache map tiles locally when possible
   - Limit WebSocket message processing rate
   - Implement backpressure for high-frequency updates

5. **Secure Communication**
   - Use HTTPS/WSS for all map tile requests
   - Validate WebSocket message signatures
   - Encrypt sensitive telemetry fields if required
   - Implement CSP headers for map iframe

### Threat Model

- **Threat**: GPS spoofing leading to false override alerts
  - **Mitigation**: Use multi-factor validation (accel data, expected physics)
  
- **Threat**: Map API key theft from client code
  - **Mitigation**: Use proxy server for map tile requests, restrict key domains

- **Threat**: Denial of service via excessive telemetry injection
  - **Mitigation**: Rate limit WebSocket messages, validate sender

## Dependencies

### Core Dependencies

1. **Map Provider Library** (Choose one):
   - **Leaflet** (Recommended for AeroTrust)
     - Version: ^1.9.4
     - License: BSD-2-Clause
     - Bundle size: ~40KB (gzipped)
     - Pros: Lightweight, fully open-source, no API key required for base map
     - Cons: Fewer built-in features than commercial alternatives
     - Tactical map tiles: Available via OpenStreetMap or custom tile server
   
   - **Mapbox GL JS** (Alternative)
     - Version: ^3.0.0
     - License: Proprietary (free tier available)
     - Bundle size: ~160KB (gzipped)
     - Pros: Beautiful default styles, excellent performance, 3D terrain
     - Cons: Requires API key, pricing at scale, vendor lock-in
   
   - **Google Maps JS API** (Alternative)
     - Version: Latest (CDN)
     - License: Proprietary
     - Bundle size: ~200KB (CDN)
     - Pros: Familiar to users, extensive features, reliable
     - Cons: Most expensive, requires API key, less customizable for dark/tactical theme

2. **React-Leaflet** (If using Leaflet)
   - Version: ^4.2.1
   - React bindings for Leaflet
   - Provides declarative component API

3. **Leaflet Plugins** (Optional enhancements):
   - `leaflet.markercluster`: ^1.5.3 - Marker clustering
   - `leaflet-rotatedmarker`: ^0.2.0 - Rotate markers for heading indicator
   - `leaflet.motion`: ^0.3.2 - Smooth marker animation

### Utility Libraries

4. **turf.js** (Geospatial calculations)
   - Version: ^6.5.0
   - Calculate bearings, distances, bounding boxes
   - Used by Override Detector for heading calculations

5. **framer-motion** (Already in project)
   - Used for smooth UI animations (popups, controls)
   - Already available in package.json

### Development Dependencies

6. **@types/leaflet**: ^1.9.0 - TypeScript definitions
7. **@types/geojson**: ^7946.0.10 - GeoJSON type definitions

### Infrastructure Requirements

- **Map Tile Server** (If using Leaflet):
  - Option 1: Use free OpenStreetMap tiles (rate-limited)
  - Option 2: Self-host tile server for tactical map style
  - Option 3: Use commercial provider (Mapbox, Stadia Maps)

- **WebSocket Server**: Already implemented (existing AeroTrust infrastructure)
- **API Server**: Already implemented (existing endpoints)

### Estimated Bundle Size Impact

- **Leaflet + React-Leaflet**: ~60KB gzipped
- **turf.js** (tree-shaken): ~25KB gzipped
- **Map components**: ~30KB gzipped
- **Total addition**: ~115KB gzipped (acceptable for feature richness)

---

## Implementation Phases

### Phase 1: Map Foundation (Week 1)
- Set up Leaflet with React-Leaflet integration
- Create InteractiveMap base component
- Implement MapControls (zoom, style switcher)
- Configure tactical/dark map style
- Replace mock grid in dashboard

### Phase 2: Live Drone Markers (Week 2)
- Create DroneMarker component with status-based styling
- Integrate WebSocket telemetry stream
- Implement marker position updates
- Add hover tooltips and click popups
- Implement marker animations (smooth movement)

### Phase 3: Trajectory Visualization (Week 2-3)
- Implement TelemetryHistoryStore service
- Create TrajectoryPath component
- Add trajectory rendering with fade effect
- Implement heading calculation
- Add trajectory pruning logic

### Phase 4: Override Detection (Week 3-4)
- Implement MovementOverrideDetector service
- Integrate with command API
- Add deviation visualization
- Implement confidence scoring
- Add override dismissal UI

### Phase 5: Performance & Polish (Week 4)
- Implement marker clustering
- Add performance monitoring
- Optimize rendering for 500+ drones
- Add error handling and fallbacks
- Final testing and bug fixes

## Recommended Technology Choice

**Recommendation: Leaflet + React-Leaflet**

**Rationale**:
1. **Cost**: Completely free, no API key or usage limits
2. **Customization**: Full control over tactical/dark theme styling
3. **Bundle Size**: Lightweight (~40KB core)
4. **Open Source**: BSD license, no vendor lock-in
5. **Community**: Large ecosystem, many plugins available
6. **Tactical Fit**: Easy to customize for cybersecurity/military aesthetic
7. **TypeScript**: Excellent type definitions available

**Trade-offs Accepted**:
- Less polished default appearance (but we want custom tactical style anyway)
- Fewer built-in 3D features (not needed for drone monitoring)
- Manual implementation of some advanced features (acceptable)

**Map Tile Provider Recommendation**: 
- Development: OpenStreetMap free tiles
- Production: Stadia Maps (dark tactical style, $50/month flat rate, no per-request fees)
- Alternative: Self-hosted tile server with custom tactical style (one-time setup cost)
