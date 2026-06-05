# Implementation Plan: Live Interactive Map

## Overview

This implementation plan transforms the AeroTrust dashboard from a mock grid visualization to a real-time geographical map using Leaflet and React-Leaflet. The plan follows a phased approach: establishing the map foundation, adding live drone markers with real-time updates, implementing trajectory visualization, building movement override detection, and finally optimizing performance for 500+ drone fleets. The implementation integrates with existing WebSocket telemetry streams and React Query API clients to provide operators with live situational awareness of drone positions, movements, and anomalies.

## Tasks

- [ ] 1. Install dependencies and set up project structure
  - Install Leaflet (^1.9.4), React-Leaflet (^4.2.1), turf.js (^6.5.0)
  - Install development dependencies: @types/leaflet, @types/geojson
  - Install Leaflet plugins: leaflet.markercluster, leaflet-rotatedmarker, leaflet.motion
  - Create directory structure: src/components/map/, src/services/map/, src/types/map.ts
  - Configure TypeScript paths for new map modules
  - _Requirements: 1.1, 1.2_

- [ ] 2. Create core map types and interfaces
  - Define TypeScript interfaces: DroneMapState, MapState, DronePositionData, TrajectoryPoint, MapBounds, ActiveCommand
  - Define types: MapStyleTheme, Position, OverrideInfo, OverrideDetection
  - Create validation utility functions for coordinate bounds, zoom levels, anomaly scores
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 3. Implement map foundation components
  - [ ] 3.1 Create InteractiveMap base component
    - Set up React-Leaflet MapContainer with center, zoom, and style props
    - Implement map initialization with error handling and retry logic (max 3 attempts)
    - Add fallback UI that displays grid-based visualization on initialization failure
    - Integrate tactical dark theme using custom tile layer configuration
    - Implement map bounds tracking and validation
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 9.1, 15.1, 15.2, 15.3, 15.4, 15.5_
  
  - [ ] 3.2 Create MapControls component
    - Implement zoom in/out buttons with level clamping (1-20)
    - Add map style selector dropdown (light, dark, satellite, tactical)
    - Create "Fit All Drones" button with auto-bounds calculation
    - Add "Follow Drone" toggle control
    - Implement layer visibility toggles (markers, trajectories, labels, grid)
    - Add connection status indicator (green/red dot)
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 10.1, 10.5, 17.1, 17.2_
  
  - [ ] 3.3 Create MapLegend component
    - Display color-coded legend for drone safety statuses
    - Show marker symbols and their meanings
    - Display connection status indicator
    - Add performance metrics display (optional toggle)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 17.1, 17.2_

  - [ ] 3.4 Write unit tests for map foundation
    - Test InteractiveMap initialization with valid/invalid props
    - Test MapControls button interactions and state updates
    - Test zoom level clamping logic
    - Test map bounds validation
    - Test fallback UI rendering on map failure
    - _Requirements: 1.3, 15.1, 15.2, 15.3_

- [ ] 4. Checkpoint - Ensure basic map renders and controls work
  - Verify map loads with tactical dark theme
  - Verify zoom and pan controls function correctly
  - Verify fallback UI displays when map initialization is forced to fail
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implement telemetry data integration
  - [ ] 5.1 Create TelemetryHistoryStore service
    - Implement addPoint method with 10-meter deduplication logic
    - Implement getTrajectory method with maxAge filtering
    - Implement calculateHeading using spherical geometry (turf.js)
    - Implement calculateDistance using Haversine formula (turf.js)
    - Implement pruneOldPoints method (auto-prune points >1 hour old)
    - Implement clear method for individual drone history
    - Add 500-point limit enforcement per drone
    - _Requirements: 5.1, 5.2, 5.4, 5.5, 5.7, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_
  
  - [ ] 5.2 Write property tests for TelemetryHistoryStore
    - **Property: Distance between same point is always 0 meters**
    - **Validates: Requirements 11.4**
    - Test with randomly generated valid coordinates
    - Verify calculateDistance(A, A) === 0
  
  - [ ] 5.3 Write property tests for heading calculations
    - **Property: Heading result is always between 0 and 360 degrees**
    - **Validates: Requirements 11.3**
    - Test with randomly generated coordinate pairs
    - Verify 0 <= calculateHeading(A, B) <= 360
  
  - [ ] 5.4 Write property tests for trajectory limits
    - **Property: Adding N points never exceeds 500-point capacity**
    - **Validates: Requirements 14.1, 14.2**
    - Generate random sequence of addPoint calls
    - Verify trajectory length <= 500 at all times
  
  - [ ] 5.5 Write property tests for distance commutativity
    - **Property: Distance from A to B equals distance from B to A**
    - **Validates: Requirements 11.6**
    - Test with randomly generated coordinate pairs
    - Verify calculateDistance(A, B) === calculateDistance(B, A)
  
  - [ ] 5.6 Write unit tests for telemetry edge cases
    - Test antimeridian crossing (longitude wrap at 180°)
    - Test pole proximity calculations (lat near ±90°)
    - Test point deduplication within 10 meters
    - Test pruning removes only points older than maxAge
    - Test chronological ordering after pruning
    - _Requirements: 5.7, 11.5, 14.5_

- [ ] 6. Implement WebSocket integration hook
  - [ ] 6.1 Extend useWebsocket hook for map telemetry
    - Subscribe to TELEMETRY_UPDATE events
    - Subscribe to FLEET_SNAPSHOT events for initial sync
    - Parse telemetry messages into DronePositionData format
    - Validate incoming coordinates, altitude, heading, speed, anomaly scores
    - Reject invalid telemetry and log warnings
    - Add auto-reconnect logic with FLEET_SNAPSHOT resync
    - _Requirements: 2.1, 2.3, 2.4, 9.2, 9.3, 9.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.7_
  
  - [ ] 6.2 Integrate React Query for fleet status
    - Use existing useGetFleetStatus hook to fetch initial drone list
    - Map FleetAssetStatus to DronePositionData
    - Handle API errors gracefully and log them
    - Maintain last known fleet data on API failure
    - _Requirements: 2.6, 9.7_
  
  - [ ] 6.3 Write unit tests for telemetry validation
    - Test coordinate validation (lat/lng bounds)
    - Test altitude validation (non-negative or null)
    - Test heading validation (0-360 or null)
    - Test anomaly score validation (0-1 or null)
    - Test XSS sanitization on drone IDs
    - Test rejection of invalid telemetry messages
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

- [ ] 7. Checkpoint - Ensure telemetry data flows correctly
  - Verify WebSocket connects and receives TELEMETRY_UPDATE events
  - Verify TelemetryHistoryStore accumulates points correctly
  - Verify invalid telemetry is rejected with proper logging
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement drone marker rendering
  - [ ] 8.1 Create DroneMarker component
    - Render Leaflet marker at drone's latitude/longitude position
    - Implement status-based marker styling (VALID=blue, ANOMALY=red, DISCONNECTED=gray, MESH_FALLBACK=orange)
    - Add directional indicator rotated to heading angle using leaflet-rotatedmarker
    - Implement smooth position animation using leaflet.motion
    - Add visual highlight for selected drone (increased size and brightness)
    - Add yellow/amber border and warning icon when hasOverride flag is true
    - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 6.5, 20.3_
  
  - [ ] 8.2 Implement marker tooltips and popups
    - Add hover tooltip displaying drone ID, safety status, and last update time
    - Create detailed popup with position coordinates, altitude, speed, heading, anomaly score, active command
    - Implement popup open/close logic on marker click
    - Handle click outside to close popup
    - Display "last seen" timestamp if telemetry not updated for >10 seconds
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 17.4, 18.5_
  
  - [ ] 8.3 Implement marker lifecycle management
    - Add markers to map when drones appear in fleet
    - Update marker positions on telemetry updates (within 100ms)
    - Mark markers as DISCONNECTED after 30 seconds without telemetry
    - Remove markers when drones leave fleet
    - Handle marker selection state changes
    - _Requirements: 2.1, 2.5, 2.6, 9.5, 20.1, 20.2, 20.4_
  
  - [ ] 8.4 Write unit tests for DroneMarker
    - Test marker renders with correct color for each safety status
    - Test directional indicator rotates to match heading
    - Test override border appears when hasOverride is true
    - Test tooltip displays correct information
    - Test popup content renders all drone details
    - Test marker selection state updates visual emphasis
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 4.2_

- [ ] 9. Implement trajectory path rendering
  - [ ] 9.1 Create TrajectoryPath component
    - Render Leaflet polyline connecting trajectory points chronologically
    - Implement gradient fade effect from recent (opaque) to old (transparent)
    - Color trajectory based on drone safety status
    - Highlight deviation segments in distinct color when isDeviation flag is true
    - Apply Douglas-Peucker simplification for paths with >100 points
    - Implement smooth animation when new segments are added
    - _Requirements: 5.2, 5.3, 6.7, 8.8_
  
  - [ ] 9.2 Integrate trajectory rendering with map
    - Fetch trajectory from TelemetryHistoryStore for each drone
    - Update trajectory paths on telemetry updates
    - Handle trajectory layer visibility toggle
    - Limit trajectory to 100 most recent points when drone count >500
    - Auto-hide trajectories if performance degradation detected
    - _Requirements: 5.1, 5.6, 8.8, 10.1, 10.3, 10.4, 16.3_
  
  - [ ] 9.3 Write unit tests for TrajectoryPath
    - Test polyline renders with correct point coordinates
    - Test gradient opacity decreases for older points
    - Test deviation segments render in distinct color
    - Test Douglas-Peucker simplification reduces point count
    - Test trajectory respects maxAge filtering
    - _Requirements: 5.2, 5.3, 5.4, 6.7_

- [ ] 10. Checkpoint - Ensure markers and trajectories render correctly
  - Verify drone markers appear at correct positions
  - Verify markers update smoothly with telemetry
  - Verify trajectories show historical paths
  - Verify status-based coloring works correctly
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Implement movement override detection
  - [ ] 11.1 Create MovementOverrideDetector service
    - Implement registerCommand method to store expected movement vectors
    - Implement checkForOverride method to compare expected vs actual headings
    - Calculate actual heading from previous and current positions using TelemetryHistoryStore
    - Calculate deviation angle between expected and actual headings
    - Implement confidence scoring (0-1) based on data quality
    - Flag override only if deviation >30° AND confidence >0.8
    - Require 3 consecutive deviating positions before confirming override
    - Implement getActiveOverrides method returning current override states
    - Implement clearOverride method for dismissal
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.9_
  
  - [ ] 11.2 Integrate override detection with commands
    - Subscribe to command submission events
    - Extract expected heading from command target location
    - Register command with MovementOverrideDetector
    - Pass telemetry updates to checkForOverride
    - Update drone state with override info
    - Log override dismissals for audit purposes
    - _Requirements: 6.1, 6.6, 6.8_
  
  - [ ] 11.3 Implement override visualization
    - Add yellow/amber border and warning icon to affected DroneMarker
    - Render deviation segments in distinct color on TrajectoryPath
    - Display toast notification with drone ID when override detected
    - Add "Dismiss Override" button in marker popup
    - Clear override visualization when dismissed
    - Auto-clear override if subsequent telemetry shows correct heading
    - _Requirements: 3.5, 6.6, 6.7, 6.8, 17.5, 17.6_
  
  - [ ] 11.4 Write property tests for override detection
    - **Property: Deviation angle is always between 0 and 180 degrees**
    - **Validates: Requirements 6.3**
    - Test with random expected and actual headings
    - Verify 0 <= deviation <= 180
  
  - [ ] 11.5 Write property tests for confidence scoring
    - **Property: Confidence score is always between 0 and 1**
    - **Validates: Requirements 6.4**
    - Test with various data quality scenarios
    - Verify 0 <= confidence <= 1
  
  - [ ] 11.6 Write property tests for zero deviation
    - **Property: Zero deviation always means confidence = 0 (no override)**
    - **Validates: Requirements 6.3**
    - Test when expected heading equals actual heading
    - Verify deviation = 0 AND confidence = 0
  
  - [ ] 11.7 Write unit tests for override detection logic
    - Test deviation calculation with various heading pairs
    - Test confidence scoring with high/low quality data
    - Test threshold trigger at 31° deviation
    - Test confidence threshold at 0.8
    - Test 3-consecutive-position requirement
    - Test override dismissal clears state
    - Test auto-clear on corrected heading
    - _Requirements: 6.3, 6.4, 6.5, 6.8, 6.9_

- [ ] 12. Implement command visualization
  - [ ] 12.1 Create command overlay components
    - Render dashed line from drone to target location for active commands
    - Display home icon marker for RETURN_TO_HOME commands
    - Display circular radius indicator for LOITER commands
    - Display landing icon for EMERGENCY_LAND commands
    - Remove command visualization when command completes or is cancelled
    - _Requirements: 18.1, 18.2, 18.3, 18.4_
  
  - [ ] 12.2 Write unit tests for command visualization
    - Test dashed line renders from drone to target
    - Test home icon appears at correct location
    - Test loiter circle has correct radius
    - Test command overlays remove when command completes
    - _Requirements: 18.1, 18.2, 18.3, 18.4_

- [ ] 13. Implement advanced map controls
  - [ ] 13.1 Add follow drone functionality
    - Implement smooth map centering on selected drone
    - Update map center continuously as followed drone moves
    - Add visual indicator showing which drone is being followed
    - Implement "Stop Following" button
    - Handle followed drone going out of bounds
    - _Requirements: 7.4, 15.6, 20.7_
  
  - [ ] 13.2 Add fit all drones functionality
    - Calculate bounding box containing all active drone markers
    - Adjust map zoom and center to fit all drones in viewport
    - Add buffer padding around bounds (10% of viewport)
    - Handle edge case of single drone (zoom to level 15)
    - _Requirements: 7.3_
  
  - [ ] 13.3 Implement layer visibility controls
    - Add toggle switches for each layer (markers, trajectories, labels, grid)
    - Update layer visibility within 100ms of toggle
    - Maintain underlying data when layers are hidden
    - Render layers in correct z-order (grid → trajectories → markers → labels)
    - Immediately display hidden layers when re-enabled
    - _Requirements: 5.6, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_
  
  - [ ] 13.4 Add center on selected drone control
    - Display "Center on Selected Drone" button when selection is outside viewport
    - Hide button when selected drone is in view or deselected
    - Animate map to center on drone when button clicked
    - Handle selected drone deletion by clearing selection and hiding button
    - _Requirements: 20.5, 20.6_
  
  - [ ] 13.5 Write integration tests for map controls
    - Test follow mode keeps map centered on moving drone
    - Test fit all drones includes all markers in viewport
    - Test layer toggles show/hide correct elements
    - Test z-order of rendered layers
    - Test center on selected drone button visibility logic
    - _Requirements: 7.3, 7.4, 10.5, 20.5, 20.7_

- [ ] 14. Checkpoint - Ensure advanced features work correctly
  - Verify override detection flags deviating drones
  - Verify command visualizations display correctly
  - Verify follow drone mode tracks selected drone
  - Verify fit all drones shows entire fleet
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 15. Implement performance optimizations
  - [ ] 15.1 Add marker clustering for high density
    - Integrate leaflet.markercluster plugin
    - Enable clustering automatically when drone count >500
    - Configure cluster threshold: >5 drones within 50px
    - Display cluster icon with count badge
    - Expand cluster on click or zoom-in
    - Handle clustering activation failure as critical error
    - _Requirements: 8.1, 8.2, 8.3, 16.4_
  
  - [ ] 15.2 Implement viewport culling
    - Calculate visible map bounds with buffer zone
    - Only render markers within viewport + buffer
    - Update visible markers when map bounds change
    - Maintain marker state for culled markers
    - _Requirements: 8.4_
  
  - [ ] 15.3 Add performance monitoring
    - Track frame rate using requestAnimationFrame
    - Measure render time for each update cycle
    - Monitor memory usage via performance.memory API
    - Log metrics to console every 10 seconds
    - Detect frame rate drops below 30fps for >5 seconds
    - Display performance warning notification on degradation
    - _Requirements: 16.1, 16.6_
  
  - [ ] 15.4 Implement performance degradation handling
    - Reduce update frequency from 60fps to 30fps on degradation
    - Disable trajectory rendering automatically
    - Simplify marker icons (remove glow effects)
    - Re-enable features when drone count drops below threshold
    - Allow manual override via performance settings panel
    - _Requirements: 8.5, 16.2, 16.3, 16.4, 16.5_
  
  - [ ] 15.5 Write performance tests
    - Test viewport culling reduces rendered marker count
    - Test clustering activates at 500-drone threshold
    - Test frame rate monitoring detects degradation
    - Test automatic feature disabling on performance drop
    - Test feature re-enabling when performance recovers
    - _Requirements: 8.4, 8.5, 16.1, 16.2, 16.3, 16.4, 16.5_

- [ ] 16. Implement map tile loading and caching
  - [ ] 16.1 Configure tile layer with caching
    - Set up OpenStreetMap tile provider for development
    - Configure browser cache headers for tile reuse
    - Implement viewport + 1-tile buffer preloading
    - Prioritize tiles closest to viewport center
    - Limit concurrent tile requests to 6
    - _Requirements: 19.1, 19.2, 19.3, 19.5, 19.6_
  
  - [ ] 16.2 Add tile error handling
    - Display placeholder tile on load failure
    - Retry failed tile request after 5 seconds (only for actual failures)
    - Log tile errors for monitoring
    - _Requirements: 9.6, 19.4_
  
  - [ ] 16.3 Write unit tests for tile loading
    - Test tile buffer calculation includes viewport + 1 tile edge
    - Test cache lookup before tile request
    - Test retry logic activates after failure
    - Test concurrent request limiting
    - _Requirements: 19.1, 19.2, 19.4, 19.6_

- [ ] 17. Implement error recovery and resilience
  - [ ] 17.1 Add map initialization retry logic
    - Implement exponential backoff retry (5s, 10s, 20s delays)
    - Max 3 retry attempts before fallback mode
    - Display retry status in loading UI
    - Persist fallback mode after exhausted retries
    - Add manual "Retry" button in error UI
    - _Requirements: 1.3, 9.1_
  
  - [ ] 17.2 Add WebSocket reconnection handling
    - Display "Live Updates Paused" banner on disconnect
    - Show red connection indicator in legend
    - Freeze marker animations during disconnect
    - Request FLEET_SNAPSHOT on reconnect
    - Resume animations and remove banner on reconnect
    - _Requirements: 9.2, 9.3, 17.2, 17.3_
  
  - [ ] 17.3 Add stale data indicators
    - Display gray outline on markers with no telemetry for >30 seconds
    - Mark drones as DISCONNECTED after 30 seconds
    - Remove stale indicator when valid telemetry received
    - _Requirements: 2.5, 9.5_
  
  - [ ] 17.4 Add loading and feedback states
    - Display loading spinner during initial data fetch
    - Show "last seen" timestamp on markers with stale data
    - Display toast notifications for override detections
    - Show visual confirmation on override dismissal
    - _Requirements: 17.3, 17.4, 17.5, 17.6_
  
  - [ ] 17.5 Write integration tests for error recovery
    - Test map retries initialization 3 times before fallback
    - Test fallback UI displays grid visualization
    - Test WebSocket reconnect triggers FLEET_SNAPSHOT
    - Test stale data indicators appear after 30 seconds
    - Test connection indicator updates on connect/disconnect
    - _Requirements: 1.3, 9.1, 9.2, 9.3, 9.5_

- [ ] 18. Implement map API security
  - [ ] 18.1 Configure environment variable loading
    - Add VITE_MAP_API_KEY to .env.example
    - Load API key from environment variables in config
    - Add validation to ensure API key is present
    - Log error if API key is missing
    - _Requirements: 13.1_
  
  - [ ] 18.2 Set up tile proxy (if using API-keyed provider)
    - Create backend proxy endpoint for tile requests
    - Route tile requests through proxy to hide API key
    - Add domain restrictions on API key
    - _Requirements: 13.2, 13.3, 13.4_
  
  - [ ] 18.3 Implement rate limiting
    - Track tile request rate in-memory
    - Throttle requests exceeding quota
    - Display warning when approaching rate limit
    - _Requirements: 13.5_
  
  - [ ] 18.4 Write security tests
    - Test API key never appears in client-side code
    - Test tile requests route through proxy
    - Test rate limiting activates at threshold
    - Test environment variable validation
    - _Requirements: 13.1, 13.2, 13.3, 13.5_

- [ ] 19. Integrate map into dashboard page
  - [ ] 19.1 Replace mock grid with InteractiveMap component
    - Import InteractiveMap into dashboard.tsx
    - Remove existing grid visualization code
    - Pass initial center and zoom props from dashboard state
    - Wire up onDroneSelect callback to dashboard selection handler
    - Wire up onBoundsChange callback to update dashboard state
    - _Requirements: 1.1, 1.2_
  
  - [ ] 19.2 Connect map to existing data sources
    - Pass WebSocket hook instance to InteractiveMap
    - Pass React Query fleet status to InteractiveMap
    - Ensure telemetry updates flow to map components
    - Verify command submission integrates with override detector
    - _Requirements: 2.1, 2.6, 6.1, 18.5_
  
  - [ ] 19.3 Write integration tests for dashboard
    - Test InteractiveMap renders in dashboard
    - Test drone selection syncs between map and dashboard
    - Test WebSocket telemetry updates map markers
    - Test command submission triggers override detection
    - _Requirements: 1.1, 2.1, 2.6, 6.1_

- [ ] 20. Final checkpoint and polish
  - [ ] 20.1 Perform end-to-end testing
    - Test complete flow: map load → markers appear → telemetry updates → trajectory renders → override detection
    - Test with 100+ simulated drones
    - Test WebSocket disconnect/reconnect scenarios
    - Test all error recovery paths
    - _Requirements: All_
  
  - [ ] 20.2 Optimize bundle size
    - Verify total map components <300KB gzipped
    - Tree-shake unused turf.js functions
    - Lazy load Leaflet plugins when needed
    - Analyze bundle with webpack-bundle-analyzer
    - _Requirements: Performance budget_
  
  - [ ] 20.3 Add accessibility improvements
    - Add ARIA labels to map controls
    - Ensure keyboard navigation works for controls
    - Add screen reader announcements for override alerts
    - Test with keyboard-only navigation
    - _Requirements: Accessibility_
  
  - [ ] 20.4 Final bug fixes and polish
    - Fix any remaining visual glitches
    - Ensure smooth animations on all interactions
    - Verify all error messages are user-friendly
    - Add JSDoc comments to public APIs
    - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability using granular acceptance criteria numbers
- Checkpoints ensure incremental validation and catch issues early
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples, edge cases, and error conditions
- The implementation uses TypeScript with React and Leaflet as specified in the design document
- Testing uses Jest, React Testing Library, and fast-check for property-based tests
- Performance optimizations activate automatically when drone count exceeds thresholds
- Security measures protect map API keys and prevent XSS attacks
- Error recovery ensures graceful degradation with fallback to grid visualization

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 2, "tasks": ["3.4", "5.1"] },
    { "id": 3, "tasks": ["5.2", "5.3", "5.4", "5.5", "5.6", "6.1", "6.2"] },
    { "id": 4, "tasks": ["6.3", "8.1", "8.2", "8.3"] },
    { "id": 5, "tasks": ["8.4", "9.1", "9.2"] },
    { "id": 6, "tasks": ["9.3", "11.1", "11.2"] },
    { "id": 7, "tasks": ["11.3", "11.4", "11.5", "11.6", "11.7", "12.1"] },
    { "id": 8, "tasks": ["12.2", "13.1", "13.2", "13.3", "13.4"] },
    { "id": 9, "tasks": ["13.5", "15.1", "15.2", "15.3", "15.4"] },
    { "id": 10, "tasks": ["15.5", "16.1", "16.2"] },
    { "id": 11, "tasks": ["16.3", "17.1", "17.2", "17.3", "17.4"] },
    { "id": 12, "tasks": ["17.5", "18.1", "18.2", "18.3"] },
    { "id": 13, "tasks": ["18.4", "19.1", "19.2"] },
    { "id": 14, "tasks": ["19.3", "20.1", "20.2", "20.3", "20.4"] }
  ]
}
```
