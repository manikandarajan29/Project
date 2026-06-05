import React, { useMemo } from 'react';
import { Marker, Tooltip, Popup } from 'react-leaflet';
import L from 'leaflet';
import type { DronePositionData } from '@/types/map';
import { Button } from '@/components/ui/button';

export interface DroneMarkerProps {
  drone: DronePositionData;
  isSelected?: boolean;
  onClick?: (droneId: string) => void;
  onDismissOverride?: (droneId: string) => void;
}

export const DroneMarker: React.FC<DroneMarkerProps> = ({
  drone,
  isSelected = false,
  onClick,
  onDismissOverride,
}) => {
  const {
    droneId,
    latitude,
    longitude,
    altitude,
    heading,
    speed,
    safetyStatus,
    anomalyScore,
    lastSeen,
    hasOverride,
    activeCommand,
  } = drone;

  // Check if data is stale
  const lastSeenDate = new Date(lastSeen);
  const timeSinceLastSeen = Date.now() - lastSeenDate.getTime();
  const isStale10s = timeSinceLastSeen > 10000; // >10s stale for tooltip
  const isStale30s = timeSinceLastSeen > 30000; // >30s stale (DISCONNECTED)

  // Determine active safety status visual class
  const status = isStale30s ? 'DISCONNECTED' : safetyStatus;

  // Custom DivIcon HTML creation to support rotation and custom Tailwind classes
  const customIcon = useMemo(() => {
    // Determine colors
    let ringColor = 'border-cyan-400 bg-cyan-950/40 text-cyan-400';
    let glowClass = 'shadow-[0_0_8px_rgba(34,211,238,0.5)]';
    let pulseClass = '';

    if (status === 'ANOMALY') {
      ringColor = 'border-red-500 bg-red-950/40 text-red-500';
      glowClass = 'shadow-[0_0_12px_rgba(239,68,68,0.8)]';
      pulseClass = 'animate-pulse';
    } else if (status === 'MESH_FALLBACK') {
      ringColor = 'border-orange-500 bg-orange-950/40 text-orange-500';
      glowClass = 'shadow-[0_0_8px_rgba(249,115,22,0.5)]';
    } else if (status === 'DISCONNECTED') {
      ringColor = 'border-gray-500 bg-gray-950/40 text-gray-400 border-dashed';
      glowClass = '';
    }

    // Override styling takes precedence
    const overrideBorder = hasOverride ? 'border-amber-500 border-3 ring-2 ring-amber-500/30' : '';
    
    // Size scaling on selection
    const sizeClass = isSelected ? 'w-9 h-9 scale-110' : 'w-8 h-8';

    // SVG Rotation styling
    const rotateAngle = heading ?? 0;
    const rotationTransform = `transform: rotate(${rotateAngle}deg);`;

    const html = `
      <div class="relative flex items-center justify-center ${sizeClass} transition-all duration-300">
        <!-- Glow/Pulse Aura -->
        <div class="absolute inset-0 rounded-full border-2 ${ringColor} ${glowClass} ${pulseClass} ${overrideBorder}"></div>
        
        <!-- Rotating Directional Arrow SVG -->
        <div class="transition-transform duration-300 flex items-center justify-center" style="${rotationTransform}">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L4 22L12 17L20 22L12 2Z" fill="currentColor" stroke="black" stroke-width="1.5" stroke-linejoin="round"/>
          </svg>
        </div>

        <!-- MESH Fallback Indicator -->
        ${status === 'MESH_FALLBACK' ? `
          <div class="absolute -bottom-1 -left-1 bg-orange-600 rounded-full w-3.5 h-3.5 flex items-center justify-center text-white text-[8px] border border-background">
            M
          </div>
        ` : ''}

        <!-- Override Alert Badge -->
        ${hasOverride ? `
          <div class="absolute -top-1 -right-1 bg-amber-500 rounded-full w-4 h-4 flex items-center justify-center text-black text-[10px] font-bold border border-background">
            !
          </div>
        ` : ''}
      </div>
    `;

    return L.divIcon({
      html,
      className: 'custom-drone-marker',
      iconSize: isSelected ? [36, 36] : [32, 32],
      iconAnchor: isSelected ? [18, 18] : [16, 16],
    });
  }, [status, heading, hasOverride, isSelected]);

  return (
    <Marker
      position={[latitude, longitude]}
      icon={customIcon}
      eventHandlers={{
        click: () => onClick?.(droneId),
      }}
    >
      {/* Tooltip on Hover */}
      <Tooltip direction="top" offset={[0, -15]} opacity={0.95}>
        <div className="font-mono text-xs p-1 space-y-1">
          <div className="font-bold flex justify-between gap-4">
            <span>ID: {droneId.substring(0, 8)}</span>
            <span className={status === 'ANOMALY' ? 'text-accent' : status === 'VALID' ? 'text-primary' : 'text-orange-500'}>
              {status}
            </span>
          </div>
          {isStale10s && (
            <div className="text-[10px] text-destructive font-semibold">
              LAST SEEN: {Math.round(timeSinceLastSeen / 1000)}s AGO
            </div>
          )}
        </div>
      </Tooltip>

      {/* Detail Popup on Click */}
      <Popup minWidth={220}>
        <div className="font-mono text-xs p-2 space-y-2 text-foreground bg-background">
          <div className="border-b border-border/50 pb-1.5 flex justify-between items-center">
            <span className="font-bold text-sm text-foreground">DRONE DETAILS</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold border ${
              status === 'ANOMALY' ? 'bg-red-950/20 text-red-500 border-red-500/30' :
              status === 'VALID' ? 'bg-cyan-950/20 text-cyan-400 border-cyan-400/30' :
              'bg-orange-950/20 text-orange-500 border-orange-500/30'
            }`}>
              {status}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
            <span className="text-muted-foreground">ASSET ID</span>
            <span className="text-right font-semibold truncate select-all" title={droneId}>
              {droneId.substring(0, 12)}...
            </span>

            <span className="text-muted-foreground">LATITUDE</span>
            <span className="text-right font-semibold">{latitude.toFixed(6)}</span>

            <span className="text-muted-foreground">LONGITUDE</span>
            <span className="text-right font-semibold">{longitude.toFixed(6)}</span>

            <span className="text-muted-foreground">ALTITUDE</span>
            <span className="text-right font-semibold">
              {altitude != null ? `${altitude.toFixed(1)} m` : 'N/A'}
            </span>

            <span className="text-muted-foreground">HEADING</span>
            <span className="text-right font-semibold">
              {heading != null ? `${heading.toFixed(0)}°` : 'N/A'}
            </span>

            <span className="text-muted-foreground">GROUND SPEED</span>
            <span className="text-right font-semibold">
              {speed != null ? `${speed.toFixed(1)} m/s` : 'N/A'}
            </span>

            {anomalyScore != null && (
              <>
                <span className="text-muted-foreground">RISK INDEX</span>
                <span className={`text-right font-bold ${anomalyScore > 0.5 ? 'text-accent' : 'text-primary'}`}>
                  {(anomalyScore * 100).toFixed(0)}%
                </span>
              </>
            )}

            <span className="text-muted-foreground">LAST TELEMETRY</span>
            <span className="text-right font-semibold">
              {lastSeenDate.toLocaleTimeString()}
            </span>
          </div>

          {activeCommand && (
            <div className="border-t border-border/50 pt-2 space-y-1 bg-muted/20 p-1.5 rounded border border-border/30">
              <div className="text-[10px] text-muted-foreground uppercase font-bold">Active Command</div>
              <div className="font-semibold text-primary">{activeCommand.actionVector}</div>
              {activeCommand.targetLocation && (
                <div className="text-[10px] text-muted-foreground">
                  Target: {activeCommand.targetLocation.lat.toFixed(4)}, {activeCommand.targetLocation.lng.toFixed(4)}
                </div>
              )}
              <div className="text-[9px] text-muted-foreground/60">
                Issued: {new Date(activeCommand.timestamp).toLocaleTimeString()}
              </div>
            </div>
          )}

          {hasOverride && onDismissOverride && (
            <div className="border-t border-border/50 pt-2 space-y-1.5">
              <div className="text-[10px] text-amber-500 font-bold uppercase flex items-center gap-1">
                ⚠️ MOVEMENT OVERRIDE
              </div>
              <Button
                size="sm"
                variant="destructive"
                onClick={(e) => {
                  // Prevent click bubbling to map
                  e.stopPropagation();
                  onDismissOverride(droneId);
                }}
                className="w-full h-7 text-[10px] font-bold font-mono tracking-wider bg-amber-600 hover:bg-amber-700 text-black border-none"
              >
                DISMISS OVERRIDE ALERT
              </Button>
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  );
};
