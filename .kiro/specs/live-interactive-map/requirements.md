# Requirements Document: Live Interactive Map

## Introduction

The Live Interactive Map feature replaces the mock grid-based visualization in the AeroTrust zero-trust drone monitoring system with a real-time geographical map interface. The system provides operators with live situational awareness by displaying drone positions, movement trajectories, and anomaly detection on actual geographical coordinates. The feature integrates with existing WebSocket telemetry infrastructure and React Query API client to deliver real-time monitoring capabilities for fleets of 500+ drones, with critical movement override detection to identify when drones deviate from commanded paths.

## Glossary

- **System**: The Live Interactive Map feature and its components
- **Map_Container**: The core map rendering component that displays geographical data
- **Drone_Marker**: Visual indicator representing a drone's position on the map
- **Trajectory_Path**: Visual line showing a drone's historical movement path
- **Override_Detector**: Service that identifies when drone movement deviates from commands
- **Telemetry_Store**: Data service managing historical position information
- **Map_Controls**: User interface elements for map interaction (zoom, style, filters)
- **Operator**: Human user monitoring the drone fleet through the interface
- **WebSocket_Stream**: Real-time communication channel delivering drone telemetry
- **Fleet_Status_API**: RESTful API providing drone fleet state information
- **Movement_Override**: Condition where drone actual path diverges from commanded path
- **Safety_Status**: Drone operational state (VALID, ANOMALY, DISCONNECTED, MESH_FALLBACK)
- **Map_Style_Theme**: Visual presentation mode (light, dark, satellite, tactical)
- **Marker_Clustering**: Grouping of nearby drone markers when density is high
- **Trajectory_Point**: Single position record in a drone's movement history
- **Command_Vector**: Expected direction of movement from an issued command
- **Heading**: Compass direction in degrees (0-360) that a drone is traveling
- **Deviation_Threshold**: Maximum acceptable angle difference between expected and actual movement

## Requirements

### Requirement 1: Map Initialization and Display

**User Story:** As an operator, I want to see a geographical map displaying my drone fleet, so that I can understand their physical locations in the real world.

#### Acceptance Criteria

1. WHEN the dashboard page loads, THE System SHALL initialize the Map_Container with a default center location and zoom level
2. WHEN the Map_Container initializes successfully, THE System SHALL display a geographical map using the tactical dark theme and maintain display for the session duration
3. IF the Map_Container initialization fails OR if successful initialization is reported but the Map_Container still fails to function, THEN THE System SHALL detect the failure condition and display a fallback error UI with the previous grid-based visualization
4. THE Map_Container SHALL support zoom levels between 1 and 20
5. THE Map_Container SHALL support panning to any valid geographical coordinate
6. WHERE the operator selects a Map_Style_Theme option, THE System SHALL apply the selected theme to the map display

### Requirement 2: Real-Time Drone Position Display

**User Story:** As an operator, I want to see live drone positions on the map, so that I can monitor their current locations in real-time.

#### Acceptance Criteria

1. WHEN the WebSocket_Stream delivers a telemetry update for a drone, THE System SHALL update that drone's Drone_Marker position on the map within 100 milliseconds
2. WHEN a drone position is updated, THE System SHALL animate the Drone_Marker smoothly to the new coordinates
3. WHEN the WebSocket_Stream actively delivers telemetry containing latitude and longitude coordinates, THE System SHALL validate they are within standard geographical bounds (-90 to 90 latitude, -180 to 180 longitude)
4. IF telemetry contains invalid coordinates, THEN THE System SHALL log a warning and maintain the drone's last valid position
5. WHEN a drone has not sent telemetry for 30 seconds, THE System SHALL mark that Drone_Marker with a DISCONNECTED Safety_Status
6. WHEN the Fleet_Status_API returns initial fleet data, THE System SHALL render Drone_Markers for all active drones

### Requirement 3: Drone Status Visualization

**User Story:** As an operator, I want to see visual indicators of drone health and status, so that I can quickly identify problems without reading detailed data.

#### Acceptance Criteria

1. WHEN a drone has Safety_Status VALID, THE System SHALL render its Drone_Marker with a blue/cyan color and steady glow effect
2. WHEN a drone has Safety_Status ANOMALY, THE System SHALL render its Drone_Marker with a red color and pulsing animation
3. WHEN a drone has Safety_Status DISCONNECTED, THE System SHALL render its Drone_Marker with a gray color and dashed border
4. WHEN a drone has Safety_Status MESH_FALLBACK, THE System SHALL render its Drone_Marker with an orange color and network icon overlay
5. WHEN a Movement_Override is detected for a drone, THE System SHALL add a yellow/amber border and warning icon to its Drone_Marker
6. WHERE a drone has a heading value, THE System SHALL display a directional indicator on the Drone_Marker oriented to that heading

### Requirement 4: Interactive Drone Information

**User Story:** As an operator, I want to interact with drone markers to view detailed information, so that I can investigate specific drones without leaving the map view.

#### Acceptance Criteria

1. WHEN an operator hovers over a Drone_Marker, THE System SHALL display a tooltip containing the drone ID, Safety_Status, and last update time
2. WHEN an operator clicks on a Drone_Marker, THE System SHALL display a popup containing detailed drone information including position coordinates, altitude, speed, heading, anomaly score, and active command
3. WHEN an operator clicks outside an open popup, THE System SHALL close the popup
4. WHEN an operator clicks on a different Drone_Marker while a popup is open, THE System SHALL close the current popup and open a new one for the selected drone
5. WHEN a drone is selected via popup, THE System SHALL immediately visually highlight that Drone_Marker with increased visual emphasis upon clicking

### Requirement 5: Trajectory Path Visualization

**User Story:** As an operator, I want to see where drones have traveled recently, so that I can understand their movement patterns and detect unusual behavior.

#### Acceptance Criteria

1. WHEN the WebSocket_Stream delivers a telemetry update for a drone, THE Telemetry_Store SHALL add a Trajectory_Point to that drone's movement history
2. WHEN a drone has accumulated Trajectory_Points including after duplicate point rejections, THE System SHALL render a Trajectory_Path connecting the points chronologically
3. WHEN rendering a Trajectory_Path, THE System SHALL apply a gradient effect that fades older segments from recent to historical
4. WHEN a Trajectory_Point is older than 1 hour, THE Telemetry_Store SHALL remove it from the drone's history
5. WHEN a drone has more than 500 Trajectory_Points, THE Telemetry_Store SHALL remove the oldest points to maintain the 500-point limit
6. WHERE the operator disables trajectory visibility via Map_Controls, THE System SHALL hide all existing Trajectory_Paths while preserving the underlying data and allowing new points to be added and rendered immediately upon re-enabling
7. WHEN two consecutive Trajectory_Points are less than 10 meters apart, THE Telemetry_Store SHALL deduplicate by not storing the second point

### Requirement 6: Movement Override Detection

**User Story:** As an operator, I want to be alerted when a drone's movement deviates from commanded direction, so that I can identify potential security threats or system compromises.

#### Acceptance Criteria

1. WHEN a command with an expected movement direction is issued to a drone, THE Override_Detector SHALL register the command with its expected Command_Vector
2. WHEN telemetry updates indicate a new position for a drone with an active command, THE Override_Detector SHALL calculate the actual movement Heading from the previous position to the current position
3. WHEN the actual Heading deviates from the expected Command_Vector by 31 degrees or more, THE Override_Detector SHALL flag a Movement_Override condition
4. WHEN calculating deviation, THE Override_Detector SHALL produce a confidence score between 0 and 1 based on the quality of the data
5. IF the confidence score is less than 0.8, THEN THE System SHALL not flag a Movement_Override
6. WHEN a Movement_Override is flagged, THE System SHALL highlight the affected Drone_Marker with visual warning indicators
7. WHEN a Movement_Override is flagged, THE System SHALL render the deviating segment of the Trajectory_Path in a distinct color
8. WHEN an operator dismisses a Movement_Override alert, THE System SHALL clear the override state for that drone and log the dismissal for audit purposes
9. WHEN three consecutive telemetry updates show deviation exceeding the Deviation_Threshold, THE System SHALL confirm the Movement_Override and trigger the visual alert

### Requirement 7: Map Navigation Controls

**User Story:** As an operator, I want to control the map view using intuitive controls, so that I can focus on specific areas or drones of interest.

#### Acceptance Criteria

1. WHEN an operator clicks the zoom-in button in Map_Controls, THE System SHALL increase the map zoom level by 1 (up to maximum of 20)
2. WHEN an operator clicks the zoom-out button in Map_Controls, THE System SHALL decrease the map zoom level by 1 (down to minimum of 1)
3. WHEN an operator clicks the "Fit All Drones" button, THE System SHALL adjust the map center and zoom to display all active Drone_Markers within the viewport
4. WHEN an operator enables "Follow Drone" mode for a specific drone, THE System SHALL automatically center the map on that drone's position as it moves
5. WHEN an operator changes the Map_Style_Theme via controls, THE System SHALL reload the map tiles with the selected style without losing marker positions
6. WHEN an operator uses scroll wheel over the map, THE System SHALL zoom in or out based on scroll direction
7. WHEN an operator clicks and drags on the map, THE System SHALL pan the map view to follow the cursor movement

### Requirement 8: Performance Optimization for Scale

**User Story:** As a system administrator, I want the map to handle 500+ drones efficiently, so that operators experience smooth performance even with large fleets.

#### Acceptance Criteria

1. WHEN the number of active drones exceeds 500, THE System SHALL automatically enable Marker_Clustering for dense areas and treat clustering activation failure as a critical system error requiring resolution
2. WHEN Marker_Clustering is active and a cluster contains more than 5 drones within 50 pixels, THE System SHALL replace individual markers with a cluster icon showing the count
3. WHEN an operator clicks on a cluster icon, THE System SHALL zoom in to expand the cluster and reveal individual Drone_Markers
4. WHEN rendering Drone_Markers, THE System SHALL only render markers within the current map viewport bounds plus a buffer zone
5. WHEN updating telemetry at high frequency, THE System SHALL throttle visual updates to a maximum of 60 frames per second
6. WHEN simplifying Trajectory_Paths for display, THE System SHALL apply Douglas-Peucker algorithm to reduce point count while maintaining path shape
7. WHEN the map is panning or zooming, THE System SHALL use CSS transforms and GPU acceleration for smooth animation
8. WHEN drone count exceeds 500, THE System SHALL limit each Trajectory_Path to the 100 most recent points

### Requirement 9: Error Recovery and Resilience

**User Story:** As an operator, I want the system to handle errors gracefully, so that I maintain situational awareness even when components fail.

#### Acceptance Criteria

1. IF the Map_Container fails to initialize after 3 retry attempts, THEN THE System SHALL persist in fallback mode displaying the grid-based visualization
2. WHEN the WebSocket_Stream connection is lost, THE System SHALL display a "Live Updates Paused" banner and connection status indicator
3. WHEN the WebSocket_Stream reconnects after a disconnection, THE System SHALL request a full fleet snapshot to resynchronize state
4. IF received telemetry contains null or NaN coordinates, THEN THE System SHALL skip that update and log a warning without crashing
5. WHEN a drone has not received valid telemetry for more than 30 seconds, THE System SHALL mark it with a "stale data" visual indicator
6. WHEN the map tile server fails to load tiles, THE System SHALL retry the request after 5 seconds and display placeholder tiles with an error pattern only if the retry fails
7. WHEN the Fleet_Status_API returns an error, THE System SHALL log the error and continue with last known fleet data

### Requirement 10: Map Layer Management

**User Story:** As an operator, I want to control which information layers are visible on the map, so that I can reduce visual clutter and focus on relevant data.

#### Acceptance Criteria

1. THE System SHALL provide Map_Controls to toggle visibility of Drone_Markers, Trajectory_Paths, labels, and grid overlays independently
2. WHEN an operator disables the Drone_Markers layer, THE System SHALL hide all markers while maintaining their underlying state and data updates
3. WHEN an operator disables the Trajectory_Paths layer, THE System SHALL hide all trajectory lines without clearing historical position data
4. WHEN an operator enables a previously disabled layer, THE System SHALL immediately begin displaying that layer with current data allowing visual updates to exceed 100 milliseconds if necessary for complete rendering
5. WHERE multiple layers are enabled, THE System SHALL render them in the correct z-order (grid, trajectories, markers, labels from bottom to top)
6. WHEN toggling layer visibility, THE System SHALL complete the visual update within 100 milliseconds

### Requirement 11: Coordinate and Heading Calculations

**User Story:** As a developer, I want accurate geospatial calculations, so that displayed headings, distances, and trajectories are correct.

#### Acceptance Criteria

1. WHEN calculating Heading between two positions, THE System SHALL use spherical geometry to account for Earth's curvature
2. WHEN calculating distance between two positions, THE System SHALL use the Haversine formula and return results in meters
3. WHEN calculating bearing or heading, THE System SHALL return a value between 0 and 360 degrees where 0/360 is north
4. WHEN the same position is compared for distance calculation, THE System SHALL return exactly 0 meters
5. WHEN calculating heading across the antimeridian (180° longitude), THE System SHALL correctly handle the longitude wrap-around
6. WHEN calculating distance, THE System SHALL ensure that distance from A to B equals distance from B to A (commutative property)

### Requirement 12: Data Validation and Sanitization

**User Story:** As a security engineer, I want all external data validated and sanitized, so that the system is protected from malicious or malformed input.

#### Acceptance Criteria

1. WHEN receiving latitude coordinates, THE System SHALL validate they are numeric values between -90 and 90 inclusive
2. WHEN receiving longitude coordinates, THE System SHALL validate they are numeric values between -180 and 180 inclusive
3. WHEN receiving altitude values, THE System SHALL validate they are non-negative numeric values or null
4. WHEN receiving heading values, THE System SHALL validate they are numeric values between 0 and 360 inclusive or null
5. WHEN receiving anomaly scores, THE System SHALL validate they are numeric values between 0.0 and 1.0 inclusive (treating 0.0 as a valid minimum score) or null
6. WHEN receiving drone identifiers, THE System SHALL sanitize them to prevent XSS attacks before rendering in the UI
7. IF any received value fails validation, THEN THE System SHALL log the validation failure with details and reject the entire telemetry update

### Requirement 13: Map API Key Security

**User Story:** As a security engineer, I want map API credentials protected, so that they cannot be stolen or abused.

#### Acceptance Criteria

1. THE System SHALL load map provider API keys exclusively from environment variables, never from hardcoded values
2. THE System SHALL not expose API keys in client-side JavaScript code or browser developer tools
3. WHERE API keys are used for tile requests, THE System SHALL proxy requests through the backend server to avoid client-side exposure
4. THE System SHALL configure domain restrictions on map API keys to prevent usage from unauthorized origins
5. THE System SHALL implement rate limiting on map tile requests to prevent quota exhaustion attacks

### Requirement 14: Telemetry History Management

**User Story:** As a developer, I want efficient telemetry history storage, so that memory usage remains bounded even with long-running sessions.

#### Acceptance Criteria

1. THE Telemetry_Store SHALL maintain a maximum of 500 Trajectory_Points per drone
2. WHEN a drone's trajectory exceeds 500 points, THE Telemetry_Store SHALL remove the oldest point before adding the new point
3. WHEN the Telemetry_Store prunes old points, THE System SHALL execute pruning every 30 seconds in a background process
4. WHEN storing a Trajectory_Point, THE Telemetry_Store SHALL include latitude, longitude, altitude, timestamp, and deviation flag allowing incomplete points as long as at least one required field is present
5. WHEN querying trajectory history, THE Telemetry_Store SHALL return points in chronological order from oldest to newest
6. THE Telemetry_Store SHALL persist timestamps in ISO 8601 format with timezone information

### Requirement 15: Map Bounds and Center Management

**User Story:** As an operator, I want the map to maintain valid state, so that I cannot navigate to invalid locations or zoom levels.

#### Acceptance Criteria

1. THE System SHALL enforce map zoom level bounds between 1 (minimum) and 20 (maximum) inclusive
2. WHEN an operator attempts to zoom beyond the minimum level, THE System SHALL clamp the zoom to 1
3. WHEN an operator attempts to zoom beyond the maximum level, THE System SHALL clamp the zoom to 20
4. WHEN the map center is updated, THE System SHALL validate the center coordinates are within valid geographical bounds
5. WHEN calculating map bounds from center and zoom, THE System SHALL ensure the bounds rectangle contains the center point
6. WHEN following a drone that moves outside current bounds, THE System SHALL smoothly pan the map to keep the drone visible

### Requirement 16: Performance Monitoring and Degradation Handling

**User Story:** As a system administrator, I want visibility into performance metrics, so that I can detect and respond to performance issues.

#### Acceptance Criteria

1. WHEN the frame rate drops below 30 frames per second for more than 5 seconds, THE System SHALL display a performance warning notification
2. WHEN performance degradation is detected, THE System SHALL automatically reduce update frequency from 60fps to 30fps
3. WHEN performance degradation is detected, THE System SHALL disable Trajectory_Path rendering to reduce computational load
4. WHEN performance degradation is detected, THE System SHALL simplify Drone_Marker icons by removing glow effects regardless of the current drone count
5. WHEN drone count returns below the performance threshold, THE System SHALL automatically re-enable disabled features
6. THE System SHALL log performance metrics including frame rate, memory usage, and render time to the browser console every 10 seconds

### Requirement 17: Accessibility and User Feedback

**User Story:** As an operator, I want clear feedback on system state, so that I understand what the system is doing and whether data is current.

#### Acceptance Criteria

1. WHEN the WebSocket_Stream is connected and receiving data, THE System SHALL display a green connection indicator in the map legend
2. WHEN the WebSocket_Stream is disconnected, THE System SHALL display a red connection indicator and "Connection Lost" message
3. WHEN the map is loading initial data AND the WebSocket_Stream connection is active, THE System SHALL display a loading spinner over the Map_Container
4. WHEN a drone's telemetry has not been updated for more than 10 seconds, THE System SHALL display a "last seen" timestamp on its Drone_Marker
5. WHEN a Movement_Override is detected, THE System SHALL display a toast notification with the affected drone ID
6. WHEN an operator dismisses a Movement_Override, THE System SHALL provide visual confirmation that the alert was dismissed

### Requirement 18: Command Integration

**User Story:** As an operator, I want to see active commands reflected on the map, so that I can understand what actions drones are executing.

#### Acceptance Criteria

1. WHEN a drone has an active command with a target location, THE System SHALL display a dashed line from the drone's current position to the target location
2. WHEN a drone executes a RETURN_TO_HOME command, THE System SHALL display a home icon at the return location
3. WHEN a drone executes a LOITER command, THE System SHALL display a circular radius indicator around the loiter position
4. WHEN a drone completes or cancels a command, THE System SHALL remove the command visualization from the map while allowing the command state to remain active
5. WHEN displaying command information in a Drone_Marker popup, THE System SHALL include the command type, target location (if applicable), and timestamp

### Requirement 19: Map Tile Loading and Caching

**User Story:** As an operator, I want fast map rendering, so that I can navigate the map without waiting for tiles to load.

#### Acceptance Criteria

1. WHEN the Map_Container loads a geographical area, THE System SHALL request map tiles for the visible viewport plus one tile buffer on each edge
2. WHEN map tiles are received, THE System SHALL cache them in the browser for reuse during the session
3. WHEN an operator pans to a previously viewed area, THE System SHALL load tiles from cache instead of requesting them again
4. WHEN a tile request fails to load, THE System SHALL display a placeholder tile and retry the request after 5 seconds only for tiles that have actually failed
5. WHEN multiple tiles are loading simultaneously, THE System SHALL prioritize tiles closest to the viewport center
6. THE System SHALL limit concurrent tile requests to a maximum of 6 to respect browser connection limits

### Requirement 20: Selection and Focus Management

**User Story:** As an operator, I want to select and focus on specific drones, so that I can track individual units of interest.

#### Acceptance Criteria

1. WHEN an operator clicks on a Drone_Marker, THE System SHALL set that drone as the selected drone
2. WHEN a drone is selected, THE System SHALL store the selected drone ID in the map state
3. WHEN a drone is selected, THE System SHALL apply visual emphasis to that Drone_Marker with increased size and brightness
4. WHEN an operator clicks on an empty area of the map, THE System SHALL deselect the currently selected drone
5. WHERE a selected drone is outside the current viewport AND the drone remains active and available, THE System SHALL provide a "Center on Selected Drone" button in Map_Controls
6. WHEN the selected drone is deleted or becomes inactive, THE System SHALL automatically clear the selection and hide the center button immediately
7. WHEN "Follow Drone" mode is enabled for the selected drone, THE System SHALL continuously center the map on that drone's position with smooth panning
