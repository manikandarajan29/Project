import React, { useState } from 'react';
import { 
  Wifi, 
  WifiOff, 
  Activity, 
  ShieldAlert, 
  Circle, 
  AlertTriangle,
  Radio
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface MapLegendProps {
  isConnected: boolean;
  droneCount: number;
  fps?: number;
  memoryUsage?: number; // in MB
  renderTimeMs?: number;
}

export const MapLegend: React.FC<MapLegendProps> = ({
  isConnected,
  droneCount,
  fps,
  memoryUsage,
  renderTimeMs,
}) => {
  const [showMetrics, setShowMetrics] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (isCollapsed) {
    return (
      <button
        onClick={() => setIsCollapsed(false)}
        className="absolute bottom-4 left-4 z-[1000] flex items-center gap-2 font-mono bg-background/95 backdrop-blur border border-border/50 rounded-lg shadow-lg px-3 py-2 text-foreground text-xs hover:bg-muted transition-all cursor-pointer select-none"
        title="Expand Legend"
        data-testid="expand-legend-btn"
      >
        <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-primary animate-pulse' : 'bg-destructive'}`} />
        <span className="font-bold uppercase tracking-wider text-[10px]">Theater Link</span>
        <span className="text-[10px] text-muted-foreground">({droneCount} Drones)</span>
        <svg className="w-3.5 h-3.5 ml-1 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"/>
        </svg>
      </button>
    );
  }

  return (
    <div className="absolute bottom-4 left-4 z-[1000] flex flex-col gap-2 font-mono max-w-xs w-64 bg-background/95 backdrop-blur border border-border/50 rounded-lg shadow-lg p-3 text-foreground text-xs select-none">
      {/* Connection and Count Header */}
      <div className="flex items-center justify-between border-b border-border/50 pb-2">
        <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-xs">
          {isConnected ? (
            <Wifi className="h-3.5 w-3.5 text-primary animate-pulse" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-destructive" />
          )}
          <span>Theater Link</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-primary' : 'bg-destructive'}`} />
            <span className="text-[10px] text-muted-foreground uppercase">
              {isConnected ? 'ONLINE' : 'LINK LOST'}
            </span>
          </div>
          <button
            onClick={() => setIsCollapsed(true)}
            className="text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded hover:bg-muted cursor-pointer flex items-center justify-center"
            title="Collapse Legend"
            data-testid="collapse-legend-btn"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Drone Count */}
      <div className="flex justify-between py-1 border-b border-border/50 text-[11px]">
        <span className="text-muted-foreground">ACTIVE DRONES</span>
        <span className="font-bold text-foreground">{droneCount} UNITS</span>
      </div>

      {/* Legend Items */}
      <div className="space-y-2 py-2">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-1">
          Asset Status Legend
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-primary text-primary" />
            <span className="text-[11px]">VALID (Secure Telemetry)</span>
          </div>
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-accent text-accent animate-pulse" />
            <span className="text-[11px] text-accent font-semibold">ANOMALY (High Risk)</span>
          </div>
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-orange-500 text-orange-500" />
            <span className="text-[11px]">MESH FALLBACK (Backup Link)</span>
          </div>
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-muted text-muted" />
            <span className="text-[11px] text-muted-foreground">DISCONNECTED (&gt;30s Stale)</span>
          </div>
          <div className="flex items-center gap-2 border-t border-border/20 pt-1.5 mt-1">
            <div className="flex items-center justify-center w-3 h-3 rounded-full border border-amber-500 bg-amber-500/20 text-amber-500 font-bold text-[8px]">
              !
            </div>
            <span className="text-[11px] text-amber-500 font-semibold">MOVEMENT OVERRIDE</span>
          </div>
        </div>
      </div>

      {/* Performance Metrics Toggle */}
      <div className="border-t border-border/50 pt-2 flex flex-col gap-1.5">
        <div className="flex justify-between items-center">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Metrics</span>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setShowMetrics(!showMetrics)}
            className="h-5 px-1.5 text-[9px] uppercase tracking-wider hover:bg-muted text-muted-foreground"
          >
            {showMetrics ? 'Hide' : 'Show'}
          </Button>
        </div>

        {showMetrics && (
          <div className="bg-black/30 rounded p-1.5 text-[10px] space-y-1 border border-border/20">
            <div className="flex justify-between">
              <span className="text-muted-foreground">RENDER RATE</span>
              <span className={`font-bold ${fps && fps < 30 ? 'text-destructive animate-pulse' : 'text-primary'}`}>
                {fps ?? 60} FPS
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">RENDER TIME</span>
              <span>{renderTimeMs !== undefined ? `${renderTimeMs.toFixed(1)}ms` : '<1ms'}</span>
            </div>
            {memoryUsage !== undefined && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">HEAP MEMORY</span>
                <span>{memoryUsage.toFixed(1)} MB</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
