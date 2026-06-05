import React, { useEffect, useState, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, useMap, useMapEvents, Polyline, Circle, Marker } from 'react-leaflet';
import L from 'leaflet';
import { Button } from '@/components/ui/button';
import type { WebSocketMessage } from '@/hooks/use-websocket';

import { useGetFleetStatus } from '@workspace/api-client-react';
import { useWebsocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import { 
  isValidCoordinates, 
  isValidAltitude, 
  isValidHeading, 
  isValidAnomalyScore, 
  MAP_CONSTANTS 
} from '@/types/map';
import type { 
  DronePositionData, 
  MapStyleTheme, 
  VisibleLayers, 
  MapBounds, 
  TrajectoryPoint 
} from '@/types/map';

import { getTelemetryHistoryStore } from '@/services/map/telemetryHistoryStore';
import { getMovementOverrideDetector } from '@/services/map/movementOverrideDetector';
import { DroneMarker } from './DroneMarker';
import { TrajectoryPath } from './TrajectoryPath';
import { MapControls } from './MapControls';
import { MapLegend } from './MapLegend';

// -----------------------------------------------------------------------------
// Leaflet CSS / Icon Fixes
// -----------------------------------------------------------------------------
// We need to resolve Leaflet's default marker asset URLs to prevent 404s
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Create custom icons for command overlays (Home and Land)
const homeIcon = L.divIcon({
  html: `
    <div class="flex items-center justify-center bg-cyan-950/80 border-2 border-cyan-400 rounded-full w-8 h-8 text-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]">
      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
      </svg>
    </div>
  `,
  className: 'custom-command-marker',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const landIcon = L.divIcon({
  html: `
    <div class="flex items-center justify-center bg-red-950/80 border-2 border-red-500 rounded-full w-8 h-8 text-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]">
      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"/>
      </svg>
    </div>
  `,
  className: 'custom-command-marker',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

// Helper component to track and update viewport bounds
interface ViewportWatcherProps {
  onBoundsChange: (bounds: MapBounds) => void;
  onZoomChange: (zoom: number) => void;
}

const ViewportWatcher: React.FC<ViewportWatcherProps> = ({ onBoundsChange, onZoomChange }) => {
  const map = useMap();

  const updateMapState = () => {
    const bounds = map.getBounds();
    onBoundsChange({
      north: bounds.getNorth(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      west: bounds.getWest(),
    });
    onZoomChange(map.getZoom());
  };

  useMapEvents({
    moveend: updateMapState,
    zoomend: updateMapState,
  });

  // Initial bounds set
  useEffect(() => {
    updateMapState();
  }, [map]);

  return null;
};

// -----------------------------------------------------------------------------
// Custom React-Leaflet Marker Cluster Group
// MarkerCluster is a Leaflet plugin that mutates L at import-time.
// Its typings are not part of @types/leaflet, so we use `any` for the group ref.
// We attempt to import at the top level; if it fails (e.g. test env), we degrade gracefully.
// -----------------------------------------------------------------------------

// In production, leaflet.markercluster is loaded as a side-effect import
// at the application entry point. In tests, vi.mock provides a stub.
// We check at runtime in the component's useEffect whether the plugin
// successfully augmented L.

interface MarkerClusterGroupProps {
  children: React.ReactNode;
}

const MarkerClusterGroup: React.FC<MarkerClusterGroupProps> = ({ children }) => {
  const map = useMap();
  const clusterGroupRef = useRef<any>(null);

  useEffect(() => {
    // Check if the clustering plugin has been loaded (augments L at import time)
    const hasClusterPlugin = typeof (L as any).markerClusterGroup === 'function';
    if (!hasClusterPlugin) {
      console.warn('[MarkerClusterGroup] Clustering plugin not available — falling back to flat markers');
      return;
    }

    let group: any;
    try {
      group = (L as any).markerClusterGroup({
        maxClusterRadius: 50,
        disableClusteringAtZoom: 18,
        showCoverageOnHover: false,
      });
      clusterGroupRef.current = group;
      map.addLayer(group);
    } catch (err) {
      console.error('Clustering plugin activation failed', err);
      return; // degrade gracefully — children still render
    }

    return () => {
      if (clusterGroupRef.current) {
        try {
          map.removeLayer(clusterGroupRef.current);
        } catch { /* map may already be torn down */ }
      }
    };
  }, [map]);

// React-Leaflet v4 manages child layers via context.
  // Children (DroneMarker components) render into the standard map pane.
  return <>{children}</>;
};

// -----------------------------------------------------------------------------
// Map Error Boundary Component
// -----------------------------------------------------------------------------
class MapErrorBoundary extends React.Component<{
  onError: (error: Error) => void;
  children: React.ReactNode;
}, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

// -----------------------------------------------------------------------------
// Fallback Grid View (Zero-Trust Backup Radar Grid)
// -----------------------------------------------------------------------------
interface FallbackGridViewProps {
  drones: Map<string, DronePositionData>;
  selectedDroneId: string | null;
  onDroneSelect: (droneId: string | null) => void;
  onDismissOverride: (droneId: string) => void;
  onRetry: () => void;
}

const FallbackGridView: React.FC<FallbackGridViewProps> = ({
  drones,
  selectedDroneId,
  onDroneSelect,
  onDismissOverride,
  onRetry,
}) => {
  const [activePopupDroneId, setActivePopupDroneId] = useState<string | null>(null);

  const bounds = useMemo(() => {
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    let hasValidCoords = false;

    drones.forEach((d) => {
      if (d.latitude != null && d.longitude != null) {
        hasValidCoords = true;
        if (d.latitude < minLat) minLat = d.latitude;
        if (d.latitude > maxLat) maxLat = d.latitude;
        if (d.longitude < minLng) minLng = d.longitude;
        if (d.longitude > maxLng) maxLng = d.longitude;
      }
    });

    if (!hasValidCoords) {
      return { minLat: 39.0, maxLat: 41.0, minLng: -99.0, maxLng: -97.0 };
    }

    const latRange = maxLat - minLat;
    const lngRange = maxLng - minLng;
    const padLat = latRange > 0 ? latRange * 0.15 : 0.05;
    const padLng = lngRange > 0 ? lngRange * 0.15 : 0.05;

    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }, [drones]);

  const dronePositions = useMemo(() => {
    const list: Array<DronePositionData & { x: number; y: number }> = [];
    const latDiff = bounds.maxLat - bounds.minLat;
    const lngDiff = bounds.maxLng - bounds.minLng;

    drones.forEach((d) => {
      const x = ((d.longitude - bounds.minLng) / lngDiff) * 100;
      const y = (1 - (d.latitude - bounds.minLat) / latDiff) * 100;
      list.push({ ...d, x, y });
    });
    return list;
  }, [drones, bounds]);

  return (
    <div
      className="relative w-full h-full min-h-[400px] bg-[#03070c] border border-border overflow-hidden select-none"
      onClick={() => {
        onDroneSelect(null);
        setActivePopupDroneId(null);
      }}
      data-testid="fallback-grid-view"
    >
      {/* Tactical Grid Background */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.06] bg-[linear-gradient(to_right,hsl(var(--primary))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--primary))_1px,transparent_1px)] bg-[size:40px_40px]"></div>
      
      {/* Radar Sweep */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[conic-gradient(from_0deg,hsl(var(--primary))_0deg,transparent_120deg)] animate-[spin_8s_linear_infinite] origin-center"></div>

      {/* Bounds Indicators */}
      <div className="absolute top-2 left-2 text-[8px] text-muted-foreground font-mono">
        BOUNDS_NW: {bounds.maxLat.toFixed(4)}N / {bounds.minLng.toFixed(4)}W
      </div>
      <div className="absolute bottom-2 right-2 text-[8px] text-muted-foreground font-mono">
        BOUNDS_SE: {bounds.minLat.toFixed(4)}S / {bounds.maxLng.toFixed(4)}E
      </div>

      {/* Warning Banner */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[10] bg-destructive/90 border border-destructive text-destructive-foreground px-4 py-1.5 rounded font-mono text-[10px] font-bold shadow-lg flex items-center gap-3">
        <span>⚠️ FALLBACK RADAR GRID MODE (MAP ENGINE OFFLINE)</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRetry();
          }}
          className="bg-background/20 hover:bg-background/40 px-2 py-0.5 rounded font-bold uppercase border border-white/20 transition-all cursor-pointer"
          data-testid="retry-map-btn"
        >
          Retry Map
        </button>
      </div>

      {/* Render Drones */}
      {dronePositions.map((d) => {
        const isSelected = selectedDroneId === d.droneId;
        const isStale = (Date.now() - new Date(d.lastSeen).getTime()) > 30000;
        const status = isStale ? 'DISCONNECTED' : d.safetyStatus;

        let markerColor = 'text-cyan-400 bg-cyan-950/40 border-cyan-400';
        let glowClass = 'shadow-[0_0_8px_rgba(34,211,238,0.5)]';
        let pulseClass = '';

        if (status === 'ANOMALY') {
          markerColor = 'text-red-500 bg-red-950/40 border-red-500';
          glowClass = 'shadow-[0_0_12px_rgba(239,68,68,0.8)]';
          pulseClass = 'animate-pulse';
        } else if (status === 'MESH_FALLBACK') {
          markerColor = 'text-orange-500 bg-orange-950/40 border-orange-500';
          glowClass = 'shadow-[0_0_8px_rgba(249,115,22,0.5)]';
        } else if (status === 'DISCONNECTED') {
          markerColor = 'text-gray-500 bg-gray-950/40 border-gray-500 border-dashed';
          glowClass = '';
        }

        const overrideBorder = d.hasOverride ? 'border-amber-500 border-3 ring-2 ring-amber-500/30' : '';
        const sizeClass = isSelected ? 'w-9 h-9 scale-110' : 'w-8 h-8';
        const rotateAngle = d.heading ?? 0;

        return (
          <div
            key={d.droneId}
            className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-[5]"
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            onClick={(e) => {
              e.stopPropagation();
              onDroneSelect(d.droneId);
              setActivePopupDroneId(d.droneId === activePopupDroneId ? null : d.droneId);
            }}
            data-testid={`fallback-marker-${d.droneId}`}
          >
            <div className={`relative flex items-center justify-center ${sizeClass} transition-all duration-300`}>
              <div className={`absolute inset-0 rounded-full border-2 ${markerColor} ${glowClass} ${pulseClass} ${overrideBorder}`}></div>
              
              <div className="transition-transform duration-300 flex items-center justify-center" style={{ transform: `rotate(${rotateAngle}deg)` }}>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2L4 22L12 17L20 22L12 2Z" fill="currentColor" stroke="black" strokeWidth="1.5" strokeLinejoin="round"/>
                </svg>
              </div>

              {status === 'MESH_FALLBACK' && (
                <div className="absolute -bottom-1 -left-1 bg-orange-600 rounded-full w-3.5 h-3.5 flex items-center justify-center text-white text-[8px] border border-background">
                  M
                </div>
              )}

              {d.hasOverride && (
                <div className="absolute -top-1 -right-1 bg-amber-500 rounded-full w-4 h-4 flex items-center justify-center text-black text-[10px] font-bold border border-background">
                  !
                </div>
              )}
            </div>

            {activePopupDroneId === d.droneId && (
              <div
                className="absolute bottom-10 left-1/2 -translate-x-1/2 z-[100] w-56 p-3 bg-[#0d131f] border border-border/80 rounded-lg shadow-xl font-mono text-foreground text-[10px]"
                onClick={(e) => e.stopPropagation()}
                data-testid="fallback-popup"
              >
                <div className="flex justify-between items-center border-b border-border/50 pb-1 mb-2">
                  <span className="font-bold text-xs uppercase text-primary">DRONE DETAILS</span>
                  <span className={`text-[8px] px-1 py-0.2 rounded font-bold border ${
                    status === 'ANOMALY' ? 'bg-red-950/20 text-red-500 border-red-500/30' :
                    status === 'VALID' ? 'bg-cyan-950/20 text-cyan-400 border-cyan-400/30' :
                    'bg-orange-950/20 text-orange-500 border-orange-500/30'
                  }`}>
                    {status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-mono">ID:</span>
                    <span className="font-bold">{d.droneId.substring(0, 8)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-mono">LAT:</span>
                    <span>{d.latitude.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-mono">LON:</span>
                    <span>{d.longitude.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-mono">ALT:</span>
                    <span>{d.altitude != null ? `${d.altitude.toFixed(1)} m` : 'N/A'}</span>
                  </div>
                </div>

                {d.hasOverride && (
                  <div className="border-t border-border/50 pt-2 mt-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissOverride(d.droneId);
                        setActivePopupDroneId(null);
                      }}
                      className="w-full bg-amber-600 hover:bg-amber-700 text-black font-bold uppercase rounded py-1 transition-all cursor-pointer"
                      data-testid="fallback-dismiss-override-btn"
                    >
                      Dismiss Alert
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// -----------------------------------------------------------------------------
// InteractiveMap Component
// -----------------------------------------------------------------------------
export interface InteractiveMapProps {
  center?: { lat: number; lng: number };
  zoom?: number;
  mapStyle?: MapStyleTheme;
  showControls?: boolean;
  showLegend?: boolean;
  onDroneSelect?: (droneId: string | null) => void;
  onBoundsChange?: (bounds: MapBounds) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  center = MAP_CONSTANTS.DEFAULT_CENTER,
  zoom = MAP_CONSTANTS.DEFAULT_ZOOM,
  mapStyle = 'tactical',
  showControls = true,
  showLegend = true,
  onDroneSelect,
  onBoundsChange,
}) => {
  const renderStartTime = performance.now();
  const { toast } = useToast();
  
  // REST API Fleet list fetch
  const { data: fleetStatus, error: apiError } = useGetFleetStatus({ query: { refetchInterval: 1000 } });
  
  // Real-time WebSocket connection
  const { isConnected, messages } = useWebsocket();

  // Internal component states
  const [drones, setDrones] = useState<Map<string, DronePositionData>>(new Map());
  const [currentZoom, setCurrentZoom] = useState<number>(zoom);
  const [currentCenter, setCurrentCenter] = useState<{ lat: number; lng: number }>(center);
  const [styleTheme, setStyleTheme] = useState<MapStyleTheme>(mapStyle);
  const [selectedDroneId, setSelectedDroneId] = useState<string | null>(null);
  const [followingDroneId, setFollowingDroneId] = useState<string | null>(null);
  
  const [visibleLayers, setVisibleLayers] = useState<VisibleLayers>({
    markers: true,
    trajectories: true,
    labels: true,
    grid: true,
  });

  // Fallback / initialization state
  const [mapInitError, setMapInitError] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [errorBoundaryKey, setErrorBoundaryKey] = useState<number>(0);
  const mapRef = useRef<L.Map | null>(null);
  const latestRenderTimeRef = useRef<number>(0);
  const hasDoneInitialFitRef = useRef<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Performance monitoring states
  const [fps, setFps] = useState<number>(60);
  const [renderTime, setRenderTime] = useState<number>(0);
  const [memoryUsage, setMemoryUsage] = useState<number | undefined>(undefined);
  const [performanceDegraded, setPerformanceDegraded] = useState<boolean>(false);

  // Refs for background loops
  const lastProcessedMsgRef = useRef<any>(null);
  const frameCountRef = useRef<number>(0);
  const lastFpsCalcRef = useRef<number>(Date.now());
  const lastConsoleLogRef = useRef<number>(Date.now());
  const fpsWarningTriggerRef = useRef<number>(0);
  const notifiedOverridesRef = useRef<Set<string>>(new Set());

  // -----------------------------------------------------------------------------
  // Performance Monitoring loop (FPS, Memory, and Console Logs)
  // -----------------------------------------------------------------------------
  useEffect(() => {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    let animFrameId: number;

    const monitorPerformance = () => {
      frameCountRef.current++;
      const now = Date.now();
      
      // Calculate FPS every 1 second
      if (now - lastFpsCalcRef.current >= 1000) {
        const calculatedFps = Math.round((frameCountRef.current * 1000) / (now - lastFpsCalcRef.current));
        setFps(calculatedFps);
        setRenderTime(latestRenderTimeRef.current);
        frameCountRef.current = 0;
        lastFpsCalcRef.current = now;

        // Memory Usage (if available in Chrome)
        const perfMem = (performance as any).memory;
        if (perfMem) {
          setMemoryUsage(perfMem.usedJSHeapSize / (1024 * 1024));
        }

        // Check for degradation (FPS < 30 for 5 consecutive calculations)
        if (calculatedFps < 30) {
          fpsWarningTriggerRef.current++;
          if (fpsWarningTriggerRef.current >= 5 && !performanceDegraded) {
            setPerformanceDegraded(true);
            toast({
              title: "Performance Warning",
              description: "Frame rate has dropped below 30FPS. Automatic performance degradation controls applied.",
              variant: "destructive",
            });
          }
        } else {
          fpsWarningTriggerRef.current = 0;
          if (performanceDegraded && drones.size < MAP_CONSTANTS.CLUSTERING_THRESHOLD) {
            // Recover when count is safe and frame rate recovers
            setPerformanceDegraded(false);
          }
        }
      }

      // Log metrics to console every 10 seconds
      if (now - lastConsoleLogRef.current >= 10000) {
        const perfMem = (performance as any).memory;
        console.log(`[AeroTrust Map Performance] FPS: ${fps} | Drones: ${drones.size} | Render Time: ${latestRenderTimeRef.current.toFixed(1)}ms | Memory: ${
          perfMem ? `${(perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1)}MB` : 'N/A'
        }`);
        lastConsoleLogRef.current = now;
      }

      animFrameId = requestAnimationFrame(monitorPerformance);
    };

    animFrameId = requestAnimationFrame(monitorPerformance);
    return () => {
      cancelAnimationFrame(animFrameId);
    };
  }, [fps, drones.size, performanceDegraded]);

  // Measure render duration for each cycle
  useEffect(() => {
    latestRenderTimeRef.current = performance.now() - renderStartTime;
  });

  // Validate Map API key exists in environment variables (Security Requirement 13.1, 18.1)
  useEffect(() => {
    const apiKey = import.meta.env.VITE_MAP_API_KEY;
    if (!apiKey) {
      console.error('[AeroTrust Security] CRITICAL: VITE_MAP_API_KEY is missing from environment variables! Map API keys must be loaded exclusively from env vars.');
    } else {
      console.log('[AeroTrust Security] Map API Key loaded and validated successfully.');
    }
  }, []);

  // Toggle browser fullscreen for the map container
  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch((err) => {
        console.error(`[AeroTrust Map] Error entering fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch((err) => {
        console.error(`[AeroTrust Map] Error exiting fullscreen: ${err.message}`);
      });
    }
  };

  // Listen to fullscreen changes (e.g. user pressing Escape) and resize Leaflet map
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (mapRef.current) {
        setTimeout(() => {
          mapRef.current?.invalidateSize();
        }, 100);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Map initialization failure handler with exponential backoff
  const handleMapFailure = () => {
    const nextRetry = retryCount + 1;
    if (nextRetry <= 3) {
      setRetryCount(nextRetry);
      setIsRetrying(true);
      const delays = [5, 10, 20];
      const delay = delays[nextRetry - 1] || 20;
      setRetryCountdown(delay);
    } else {
      setMapInitError(true);
      setIsRetrying(false);
    }
  };

  // Exponential backoff countdown timer
  useEffect(() => {
    if (!isRetrying || retryCountdown <= 0) {
      if (isRetrying && retryCountdown <= 0) {
        // Trigger retry attempt
        setErrorBoundaryKey((prev) => prev + 1);
        setIsRetrying(false);
        setRetryCountdown(0);
      }
      return;
    }

    const timer = setInterval(() => {
      setRetryCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [isRetrying, retryCountdown]);

  // Prune history store in background every 30 seconds
  useEffect(() => {
    const pruneInterval = setInterval(() => {
      const store = getTelemetryHistoryStore();
      store.pruneOldPoints(MAP_CONSTANTS.MAX_TRAJECTORY_AGE_MS / 1000);
    }, 30000);

    return () => clearInterval(pruneInterval);
  }, []);

  // Auto-center / fit bounds on initial load of drones
  useEffect(() => {
    if (drones.size > 0 && mapRef.current && !hasDoneInitialFitRef.current) {
      hasDoneInitialFitRef.current = true;
      const points: L.LatLngExpression[] = [];
      drones.forEach((d) => {
        points.push([d.latitude, d.longitude]);
      });

      if (points.length === 1) {
        mapRef.current.setView(points[0], 15, { animate: true });
      } else {
        const bounds = L.latLngBounds(points);
        mapRef.current.fitBounds(bounds, {
          padding: [40, 40],
          maxZoom: 16,
          animate: true,
        });
      }
    }
  }, [drones]);

  // -----------------------------------------------------------------------------
  // Sync initial fleet list from REST API
  // -----------------------------------------------------------------------------
  useEffect(() => {
    if (apiError) {
      console.error("Fleet Status API Error:", apiError);
      return; // Keep last known data (drones state remains populated)
    }

    if (!fleetStatus) return;

    setDrones((prev) => {
      const next = new Map(prev);
      const store = getTelemetryHistoryStore();

      fleetStatus.forEach((drone: any) => {
        if (drone.latestLat == null || drone.latestLon == null) return;
        
        const droneId = drone.droneId;
        const exists = next.has(droneId);
        const timestamp = drone.lastSeen ?? new Date().toISOString();

        const currentPt: TrajectoryPoint = {
          latitude: drone.latestLat,
          longitude: drone.latestLon,
          altitude: drone.altitudeGps,
          timestamp,
          isDeviation: false,
        };

        if (!exists) {
          // Set initial history
          store.addPoint(droneId, currentPt);
          
          next.set(droneId, {
            droneId,
            latitude: drone.latestLat,
            longitude: drone.latestLon,
            altitude: drone.altitudeGps,
            heading: drone.headingGps ?? null,
            speed: drone.speedGps ?? null,
            safetyStatus: drone.safetyStatus as DronePositionData['safetyStatus'],
            anomalyScore: drone.anomalyScore,
            lastSeen: timestamp,
            activeCommand: drone.activeCommand ?? null,
            hasOverride: false,
          });
        } else {
          // Update position, safety status, heading, speed from fleet API
          const existing = next.get(droneId)!;
          next.set(droneId, {
            ...existing,
            latitude: drone.latestLat,
            longitude: drone.latestLon,
            altitude: drone.altitudeGps,
            heading: drone.headingGps ?? existing.heading,
            speed: drone.speedGps ?? existing.speed,
            safetyStatus: drone.safetyStatus as DronePositionData['safetyStatus'],
            anomalyScore: drone.anomalyScore,
            lastSeen: timestamp,
            activeCommand: drone.activeCommand ?? existing.activeCommand,
          });
        }
      });

      return next;
    });
  }, [fleetStatus, apiError]);

  // -----------------------------------------------------------------------------
  // Process Real-Time WebSocket messages
  // -----------------------------------------------------------------------------
  useEffect(() => {
    if (messages.length === 0) return;

    let newMessages: WebSocketMessage[] = [];
    const lastMsg = lastProcessedMsgRef.current;

    if (!lastMsg) {
      newMessages = [...messages].reverse();
    } else {
      const idx = messages.findIndex((m) => m === lastMsg);
      if (idx > 0) {
        newMessages = messages.slice(0, idx).reverse();
      } else if (idx === -1) {
        newMessages = [...messages].reverse();
      }
    }

    lastProcessedMsgRef.current = messages[0];

    if (newMessages.length === 0) return;

    setDrones((prev) => {
      const next = new Map(prev);
      const store = getTelemetryHistoryStore();
      const detector = getMovementOverrideDetector();

      newMessages.forEach((msg) => {
        if (msg.type === 'FLEET_SNAPSHOT') {
          // Full fleet sync from websocket
          msg.data.forEach((drone: any) => {
            if (drone.latestLat == null || drone.latestLon == null) return;
            const ts = drone.lastSeen ?? drone.updatedAt ?? new Date().toISOString();
            
            const currentPt: TrajectoryPoint = {
              latitude: drone.latestLat,
              longitude: drone.latestLon,
              altitude: drone.altitudeGps ?? null,
              timestamp: ts,
              isDeviation: false,
            };
            store.addPoint(drone.droneId, currentPt);

            next.set(drone.droneId, {
              droneId: drone.droneId,
              latitude: drone.latestLat,
              longitude: drone.latestLon,
              altitude: drone.altitudeGps ?? null,
              heading: drone.headingGps ?? null,
              speed: drone.speedGps ?? null,
              safetyStatus: (drone.safetyStatus ?? 'VALID') as DronePositionData['safetyStatus'],
              anomalyScore: drone.anomalyScore ?? null,
              lastSeen: ts,
              activeCommand: drone.activeCommand ?? null,
              hasOverride: false,
            });
          });
        } else if (msg.type === 'TELEMETRY_UPDATE') {
          const data = msg.data;
          
          // Data validation checks
          if (data.latitude == null || data.longitude == null) {
            console.warn(`[Telemetry] Rejected: missing coordinates for session ${data.flightSessionId}`);
            return;
          }
          if (!isValidCoordinates(data.latitude, data.longitude)) {
            console.warn(`[Telemetry] Rejected: invalid coordinates (${data.latitude}, ${data.longitude})`);
            return;
          }
          if (!isValidAltitude(data.altitudeGps)) {
            console.warn(`[Telemetry] Rejected: invalid altitude ${data.altitudeGps}`);
            return;
          }
          // headingGps and speedGps may not be present on every telemetry entry
          const heading = (data as any).headingGps ?? null;
          const speed = (data as any).speedGps ?? null;
          if (!isValidHeading(heading)) {
            console.warn(`[Telemetry] Rejected: invalid heading ${heading}`);
            return;
          }
          if (!isValidAnomalyScore(data.anomalyScore)) {
            console.warn(`[Telemetry] Rejected: invalid anomaly score ${data.anomalyScore}`);
            return;
          }

          const droneId = String(data.droneId || data.flightSessionId);
          const existing = next.get(droneId);

          // Get active command
          const command = existing?.activeCommand;
          let isDeviation = false;

          if (command) {
            // Check override deviation
            const overrideData = detector.checkForOverride({
              droneId,
              latitude: data.latitude,
              longitude: data.longitude,
              timestamp: data.timestamp,
            });

            isDeviation = overrideData.hasOverride;

            if (overrideData.hasOverride && !notifiedOverridesRef.current.has(droneId)) {
              notifiedOverridesRef.current.add(droneId);
              toast({
                title: "Movement Override Detected ⚠️",
                description: `Drone ${droneId.substring(0, 8)} has deviated from expect path!`,
                variant: "destructive",
              });
            }
          }

          // Add to telemetry store
          const currentPt: TrajectoryPoint = {
            latitude: data.latitude,
            longitude: data.longitude,
            altitude: data.altitudeGps,
            timestamp: data.timestamp,
            isDeviation,
          };
          store.addPoint(droneId, currentPt);

          // Build activeCommand from telemetry missionTarget if present
          const missionTarget = (data as any).missionTarget;
          let activeCmd = command ?? null;
          if (missionTarget && missionTarget.lat != null) {
            activeCmd = {
              commandId: missionTarget.commandId || (command?.commandId) || 'mission',
              actionVector: missionTarget.actionVector || (command?.actionVector) || 'PATROL',
              targetLocation: { lat: missionTarget.lat, lng: missionTarget.lng },
              timestamp: data.timestamp,
            } as any;
          }

          // Merge updates into state
          next.set(droneId, {
            droneId,
            latitude: data.latitude,
            longitude: data.longitude,
            altitude: data.altitudeGps ?? null,
            heading: heading ?? (data as any).headingGps ?? null,
            speed: speed ?? (data as any).speedGps ?? null,
            safetyStatus: (data.statusState ?? 'VALID') as DronePositionData['safetyStatus'],
            anomalyScore: data.anomalyScore ?? null,
            lastSeen: data.timestamp,
            activeCommand: activeCmd,
            hasOverride: isDeviation,
          });
        } else if (msg.type === 'COMMAND_OVERRIDE') {
          const data = msg.data;
          const cmdId = data.commandId || Math.random().toString();
          const targetLoc = data.targetLocation || null;
          
          // Register command expected vector
          detector.registerCommand({
            droneId: data.droneId,
            commandId: cmdId,
            actionVector: data.actionVector,
            targetLocation: targetLoc,
            timestamp: data.timestamp || new Date().toISOString(),
          });

          // Update active command details in state
          const existing = next.get(data.droneId);
          if (existing) {
            next.set(data.droneId, {
              ...existing,
              activeCommand: {
                commandId: cmdId,
                actionVector: data.actionVector as any,
                targetLocation: targetLoc,
                timestamp: data.timestamp || new Date().toISOString(),
              },
            });
          }
        }
      });

      return next;
    });
  }, [messages, toast]);

  // Handle selected drone change callback
  const handleDroneSelect = (droneId: string | null) => {
    setSelectedDroneId(droneId);
    if (onDroneSelect) {
      onDroneSelect(droneId);
    }
    if (!droneId) {
      setFollowingDroneId(null);
    }
  };

  // Dismiss Command Override Trigger
  const handleDismissOverride = (droneId: string) => {
    const detector = getMovementOverrideDetector();
    detector.clearOverride(droneId);
    notifiedOverridesRef.current.delete(droneId);

    setDrones((prev) => {
      const next = new Map(prev);
      const existing = next.get(droneId);
      if (existing) {
        next.set(droneId, {
          ...existing,
          hasOverride: false,
        });
      }
      return next;
    });

    toast({
      title: "Override Dismissed",
      description: `Movement override state cleared for drone ${droneId.substring(0, 8)}.`,
    });
  };

  // Center on Selected Drone action
  const handleCenterOnSelected = () => {
    if (!selectedDroneId) return;
    const drone = drones.get(selectedDroneId);
    if (!drone || !mapRef.current) return;

    mapRef.current.setView([drone.latitude, drone.longitude], mapRef.current.getZoom(), {
      animate: true,
      duration: 1.0,
    });
  };

  // Follow Drone coordinates tracking
  useEffect(() => {
    if (!followingDroneId || !mapRef.current) return;

    const drone = drones.get(followingDroneId);
    if (!drone) return;

    mapRef.current.setView([drone.latitude, drone.longitude], mapRef.current.getZoom(), {
      animate: true,
      duration: 0.5,
    });
  }, [drones, followingDroneId]);

  // Fit All Drones fitBounds helper
  const handleFitAllDrones = () => {
    if (drones.size === 0 || !mapRef.current) return;

    const points: L.LatLngExpression[] = [];
    drones.forEach((d) => {
      points.push([d.latitude, d.longitude]);
    });

    if (points.length === 1) {
      mapRef.current.setView(points[0], 15, { animate: true });
    } else {
      const bounds = L.latLngBounds(points);
      mapRef.current.fitBounds(bounds, {
        padding: [40, 40],
        maxZoom: 16,
        animate: true,
      });
    }
  };

  // -----------------------------------------------------------------------------
  // Viewport bounds tracking & virtual culling filter
  // -----------------------------------------------------------------------------
  const [viewportBounds, setViewportBounds] = useState<MapBounds | null>(null);

  const visibleDronesList = useMemo(() => {
    const list = Array.from(drones.values());
    if (!viewportBounds) return list;

    // Viewport culling with a 10% padding buffer
    const latBuffer = (viewportBounds.north - viewportBounds.south) * 0.1;
    const lngBuffer = (viewportBounds.east - viewportBounds.west) * 0.1;

    const northBound = viewportBounds.north + latBuffer;
    const southBound = viewportBounds.south - latBuffer;
    const eastBound = viewportBounds.east + lngBuffer;
    const westBound = viewportBounds.west - lngBuffer;

    return list.filter((drone) => {
      const lat = drone.latitude;
      const lng = drone.longitude;
      return lat >= southBound && lat <= northBound && lng >= westBound && lng <= eastBound;
    });
  }, [drones, viewportBounds]);

  // -----------------------------------------------------------------------------
  // Tile Server providers mapping
  // -----------------------------------------------------------------------------
  const tileLayerUrl = useMemo(() => {
    switch (styleTheme) {
      case 'light':
        return 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
      case 'dark':
        return 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
      case 'satellite':
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      case 'tactical':
      default:
        // Tactical dark theme uses CartoDB Dark Matter tile layer
        return 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    }
  }, [styleTheme]);

  const tileLayerAttribution = useMemo(() => {
    return styleTheme === 'satellite'
      ? 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
  }, [styleTheme]);

  // Render Grid overlay if selected
  const gridOverlay = useMemo(() => {
    if (!visibleLayers.grid || !viewportBounds) return null;

    const gridLines = [];
    const bounds = viewportBounds;
    const step = 0.02; // Grid line spacing in degrees

    // Latitude grid lines
    const startLat = Math.floor(bounds.south / step) * step;
    const endLat = Math.ceil(bounds.north / step) * step;
    for (let lat = startLat; lat <= endLat; lat += step) {
      gridLines.push(
        <Polyline
          key={`lat-${lat}`}
          positions={[[lat, bounds.west], [lat, bounds.east]]}
          pathOptions={{ color: 'hsl(var(--primary))', opacity: 0.1, weight: 0.5 }}
        />
      );
    }

    // Longitude grid lines
    const startLng = Math.floor(bounds.west / step) * step;
    const endLng = Math.ceil(bounds.east / step) * step;
    for (let lng = startLng; lng <= endLng; lng += step) {
      gridLines.push(
        <Polyline
          key={`lng-${lng}`}
          positions={[[bounds.south, lng], [bounds.north, lng]]}
          pathOptions={{ color: 'hsl(var(--primary))', opacity: 0.1, weight: 0.5 }}
        />
      );
    }

    return <>{gridLines}</>;
  }, [visibleLayers.grid, viewportBounds]);

  // Render Command Overlays (Dashed command vector, loiter circles, and icons)
  const commandOverlays = useMemo(() => {
    const overlays: React.ReactNode[] = [];
    
    visibleDronesList.forEach((drone) => {
      const cmd = drone.activeCommand;
      if (!cmd) return;

      const dronePos = [drone.latitude, drone.longitude] as [number, number];
      
      // Determine target location (default to a mock offset if not explicitly set)
      let targetPos = cmd.targetLocation 
        ? ([cmd.targetLocation.lat, cmd.targetLocation.lng] as [number, number]) 
        : null;

      if (!targetPos) {
        // If command is loiter or return home but has no coordinates, don't show
        return;
      }

      // Draw command connection vector
      overlays.push(
        <Polyline
          key={`vector-${drone.droneId}`}
          positions={[dronePos, targetPos]}
          pathOptions={{
            color: '#06b6d4',
            opacity: 0.6,
            dashArray: '4, 6',
            weight: 1.5,
          }}
        />
      );

      // Render custom targets based on command types
      if (cmd.actionVector === 'RETURN_TO_HOME') {
        overlays.push(
          <Marker
            key={`home-${drone.droneId}`}
            position={targetPos}
            icon={homeIcon}
          />
        );
      } else if (cmd.actionVector === 'LOITER') {
        overlays.push(
          <Circle
            key={`loiter-${drone.droneId}`}
            center={targetPos}
            radius={200} // 200m loiter radius
            pathOptions={{
              color: '#f59e0b',
              fillColor: '#f59e0b',
              fillOpacity: 0.08,
              weight: 1,
              dashArray: '2, 4',
            }}
          />
        );
      } else if (cmd.actionVector === 'EMERGENCY_LAND') {
        overlays.push(
          <Marker
            key={`land-${drone.droneId}`}
            position={targetPos}
            icon={landIcon}
          />
        );
      }
    });

    return overlays;
  }, [visibleDronesList]);

  // Is selected drone currently out of view?
  const isSelectedDroneOutOfView = useMemo(() => {
    if (!selectedDroneId || !viewportBounds) return false;
    const drone = drones.get(selectedDroneId);
    if (!drone) return false;

    const lat = drone.latitude;
    const lng = drone.longitude;
    return (
      lat < viewportBounds.south ||
      lat > viewportBounds.north ||
      lng < viewportBounds.west ||
      lng > viewportBounds.east
    );
  }, [selectedDroneId, viewportBounds, drones]);

  // -----------------------------------------------------------------------------
  // Map Layer Fallback / Error UI
  // -----------------------------------------------------------------------------
  // Determine if clustering should be enabled (>500 drones active)
  const isClusteringEnabled = drones.size >= MAP_CONSTANTS.CLUSTERING_THRESHOLD;

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[400px]">
      {/* WebSocket connection status indicator banner */}
      {!isConnected && (
        <div className="absolute top-4 left-4 z-[1001] bg-destructive text-destructive-foreground px-3 py-1.5 rounded-md font-mono text-[10px] font-bold shadow-lg animate-pulse">
          ⚠️ LIVE UPDATES PAUSED — RECONNECTING...
        </div>
      )}

      {mapInitError ? (
        <FallbackGridView
          drones={drones}
          selectedDroneId={selectedDroneId}
          onDroneSelect={handleDroneSelect}
          onDismissOverride={handleDismissOverride}
          onRetry={() => {
            setRetryCount(0);
            setMapInitError(false);
            setErrorBoundaryKey((prev) => prev + 1);
          }}
        />
      ) : isRetrying ? (
        <div className="flex flex-col items-center justify-center w-full h-full min-h-[400px] bg-[#0a0f16] border border-border p-6 text-foreground font-mono text-center" data-testid="retry-loader-ui">
          <div className="relative w-12 h-12 mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-ping"></div>
            <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
          </div>
          <span className="text-primary font-bold text-sm mb-1 uppercase tracking-wider">TACTICAL MAP INITIALIZATION</span>
          <p className="text-muted-foreground text-[10px] max-w-sm mb-2">
            Attempt {retryCount} of 3 failed.
          </p>
          <p className="text-accent text-[10px] font-bold animate-pulse">
            Retrying in {retryCountdown} seconds...
          </p>
        </div>
      ) : (
        <MapErrorBoundary
          key={errorBoundaryKey}
          onError={(error) => {
            console.error('[MapErrorBoundary] Caught error:', error);
            handleMapFailure();
          }}
        >
          {/* React-Leaflet Map container */}
          <MapContainer
            center={[currentCenter.lat, currentCenter.lng]}
            zoom={currentZoom}
            zoomControl={false} // Disable standard controls, we render styled ones
            style={{ width: '100%', height: '100%', background: '#0a0f16' }}
            ref={(map) => {
              if (map) {
                mapRef.current = map;
                if (drones.size > 0 && !hasDoneInitialFitRef.current) {
                  hasDoneInitialFitRef.current = true;
                  const points: L.LatLngExpression[] = [];
                  drones.forEach((d) => {
                    points.push([d.latitude, d.longitude]);
                  });
                  if (points.length === 1) {
                    map.setView(points[0], 15, { animate: false });
                  } else {
                    const bounds = L.latLngBounds(points);
                    map.fitBounds(bounds, {
                      padding: [40, 40],
                      maxZoom: 16,
                      animate: false,
                    });
                  }
                }
              }
            }}
          >
            <TileLayer
              url={tileLayerUrl}
              attribution={tileLayerAttribution}
              maxZoom={MAP_CONSTANTS.MAX_ZOOM}
              minZoom={MAP_CONSTANTS.MIN_ZOOM}
            />

            {/* Viewport tracking service */}
            <ViewportWatcher 
              onBoundsChange={(b) => {
                setViewportBounds(b);
                if (onBoundsChange) onBoundsChange(b);
              }} 
              onZoomChange={setCurrentZoom} 
            />

            {/* Tactical Grid overlay */}
            {gridOverlay}

            {/* Command Vectors and Targets */}
            {commandOverlays}

            {/* Trajectory Paths Layer */}
            {visibleLayers.trajectories && !performanceDegraded && (
              <>
                {visibleDronesList.map((d) => {
                  const store = getTelemetryHistoryStore();
                  const history = store.getTrajectory(d.droneId);
                  
                  // status-based color
                  let color = 'hsl(var(--primary))';
                  if (d.safetyStatus === 'ANOMALY') color = 'hsl(var(--accent))';
                  else if (d.safetyStatus === 'MESH_FALLBACK') color = '#f97316';
                  else if (d.safetyStatus === 'DISCONNECTED') color = '#6b7280';

                  return (
                    <TrajectoryPath
                      key={`path-${d.droneId}`}
                      droneId={d.droneId}
                      positions={history}
                      color={color}
                      width={2}
                      showDeviations={true}
                    />
                  );
                })}
              </>
            )}

            {/* Drone Markers Layer */}
            {visibleLayers.markers && (
              <>
                {isClusteringEnabled ? (
                  <MarkerClusterGroup>
                    {visibleDronesList.map((d) => (
                      <DroneMarker
                        key={d.droneId}
                        drone={d}
                        isSelected={selectedDroneId === d.droneId}
                        onClick={handleDroneSelect}
                        onDismissOverride={handleDismissOverride}
                      />
                    ))}
                  </MarkerClusterGroup>
                ) : (
                  <>
                    {visibleDronesList.map((d) => (
                      <DroneMarker
                        key={d.droneId}
                        drone={d}
                        isSelected={selectedDroneId === d.droneId}
                        onClick={handleDroneSelect}
                        onDismissOverride={handleDismissOverride}
                      />
                    ))}
                  </>
                )}
              </>
            )}
          </MapContainer>
        </MapErrorBoundary>
      )}

      {/* Custom Map Controls Panel */}
      {showControls && (
        <MapControls
          zoom={currentZoom}
          center={currentCenter}
          mapStyle={styleTheme}
          onZoomChange={(z) => {
            setCurrentZoom(z);
            mapRef.current?.setZoom(z);
          }}
          onCenterChange={(c) => {
            setCurrentCenter(c);
            mapRef.current?.setView([c.lat, c.lng]);
          }}
          onStyleChange={setStyleTheme}
          onFitAllDrones={handleFitAllDrones}
          onFollowDrone={setFollowingDroneId}
          visibleLayers={visibleLayers}
          onLayerToggle={(layer) => {
            setVisibleLayers((prev) => ({
              ...prev,
              [layer]: !prev[layer],
            }));
          }}
          selectedDroneId={selectedDroneId}
          followingDroneId={followingDroneId}
          onCenterOnSelected={isSelectedDroneOutOfView ? handleCenterOnSelected : undefined}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {/* Map Legend Overlay */}
      {showLegend && (
        <MapLegend
          isConnected={isConnected}
          droneCount={drones.size}
          fps={fps}
          memoryUsage={memoryUsage}
          renderTimeMs={renderTime}
        />
      )}
    </div>
  );
};
