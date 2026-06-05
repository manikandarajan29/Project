import React from 'react';
import { 
  ZoomIn, 
  ZoomOut, 
  Layers, 
  Maximize, 
  Eye, 
  Compass, 
  LayoutGrid, 
  Tag,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import type { MapStyleTheme, VisibleLayers } from '@/types/map';
import { MAP_CONSTANTS } from '@/types/map';

export interface MapControlsProps {
  zoom: number;
  center: { lat: number; lng: number };
  mapStyle: MapStyleTheme;
  onZoomChange: (zoom: number) => void;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  onStyleChange: (style: MapStyleTheme) => void;
  onFitAllDrones: () => void;
  onFollowDrone: (droneId: string | null) => void;
  
  // Extended controls
  visibleLayers?: VisibleLayers;
  onLayerToggle?: (layer: keyof VisibleLayers) => void;
  selectedDroneId?: string | null;
  followingDroneId?: string | null;
  onCenterOnSelected?: () => void;

  // Fullscreen support
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export const MapControls: React.FC<MapControlsProps> = ({
  zoom,
  mapStyle,
  onZoomChange,
  onStyleChange,
  onFitAllDrones,
  onFollowDrone,
  visibleLayers = { markers: true, trajectories: true, labels: true, grid: true },
  onLayerToggle,
  selectedDroneId,
  followingDroneId,
  onCenterOnSelected,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const handleZoomIn = () => {
    onZoomChange(Math.min(MAP_CONSTANTS.MAX_ZOOM, zoom + 1));
  };

  const handleZoomOut = () => {
    onZoomChange(Math.max(MAP_CONSTANTS.MIN_ZOOM, zoom - 1));
  };

  const isFollowing = followingDroneId !== null && followingDroneId !== undefined && followingDroneId === selectedDroneId;

  const handleFollowToggle = () => {
    if (isFollowing) {
      onFollowDrone(null);
    } else if (selectedDroneId) {
      onFollowDrone(selectedDroneId);
    }
  };

  return (
    <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2 font-mono">
      {/* Zoom Controls */}
      <div className="flex flex-col bg-background/95 backdrop-blur border border-border/50 rounded-lg shadow-lg overflow-hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleZoomIn}
          disabled={zoom >= MAP_CONSTANTS.MAX_ZOOM}
          className="h-10 w-10 hover:bg-muted rounded-none border-b border-border/50 text-foreground"
          title="Zoom In"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <div className="text-[10px] text-center py-1 font-bold bg-muted/30 border-b border-border/50 text-muted-foreground">
          {zoom}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleZoomOut}
          disabled={zoom <= MAP_CONSTANTS.MIN_ZOOM}
          className="h-10 w-10 hover:bg-muted rounded-none text-foreground"
          title="Zoom Out"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
      </div>

      {/* Map Action Controls */}
      <div className="flex flex-col bg-background/95 backdrop-blur border border-border/50 rounded-lg shadow-lg p-1 gap-1">
        {/* Fit All Drones */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onFitAllDrones}
          className="h-9 w-9 hover:bg-muted text-foreground"
          title="Fit All Drones"
        >
          <Maximize className="h-4 w-4" />
        </Button>

        {/* Follow Drone (only active if a drone is selected) */}
        <Button
          variant={isFollowing ? 'default' : 'ghost'}
          size="icon"
          onClick={handleFollowToggle}
          disabled={!selectedDroneId}
          className={`h-9 w-9 ${isFollowing ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'}`}
          title={selectedDroneId ? (isFollowing ? "Stop Following" : "Follow Selected Drone") : "Select a drone to follow"}
        >
          <Compass className={`h-4 w-4 ${isFollowing ? 'animate-spin' : ''}`} />
        </Button>

        {/* Center on Selected (if selected drone is out of view) */}
        {selectedDroneId && onCenterOnSelected && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onCenterOnSelected}
            className="h-9 w-9 hover:bg-muted text-accent animate-pulse"
            title="Center on Selected Drone"
          >
            <Eye className="h-4 w-4" />
          </Button>
        )}

        {/* Fullscreen Toggle */}
        {onToggleFullscreen && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleFullscreen}
            className="h-9 w-9 hover:bg-muted text-foreground"
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            data-testid="fullscreen-btn"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>

      {/* Layer and Style Controls */}
      <div className="flex flex-col bg-background/95 backdrop-blur border border-border/50 rounded-lg shadow-lg p-1 gap-1">
        {/* Layer Toggle Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 hover:bg-muted text-foreground"
              title="Layers"
            >
              <Layers className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 font-mono border-border bg-background/95 backdrop-blur">
            <DropdownMenuLabel className="text-xs uppercase text-muted-foreground tracking-wider">Layers</DropdownMenuLabel>
            <DropdownMenuSeparator className="border-border" />
            {onLayerToggle && (
              <div className="p-2 space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="markers-layer" className="text-xs flex items-center gap-2 cursor-pointer">
                    <Compass className="h-3.5 w-3.5 text-muted-foreground" />
                    Drone Markers
                  </Label>
                  <Switch
                    id="markers-layer"
                    checked={visibleLayers.markers}
                    onCheckedChange={() => onLayerToggle('markers')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="trajectories-layer" className="text-xs flex items-center gap-2 cursor-pointer">
                    <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                    Trajectories
                  </Label>
                  <Switch
                    id="trajectories-layer"
                    checked={visibleLayers.trajectories}
                    onCheckedChange={() => onLayerToggle('trajectories')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="labels-layer" className="text-xs flex items-center gap-2 cursor-pointer">
                    <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                    Labels / Tooltips
                  </Label>
                  <Switch
                    id="labels-layer"
                    checked={visibleLayers.labels}
                    onCheckedChange={() => onLayerToggle('labels')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="grid-layer" className="text-xs flex items-center gap-2 cursor-pointer">
                    <LayoutGrid className="h-3.5 w-3.5 text-muted-foreground" />
                    Grid Overlay
                  </Label>
                  <Switch
                    id="grid-layer"
                    checked={visibleLayers.grid}
                    onCheckedChange={() => onLayerToggle('grid')}
                  />
                </div>
              </div>
            )}
            
            <DropdownMenuSeparator className="border-border" />
            <DropdownMenuLabel className="text-xs uppercase text-muted-foreground tracking-wider">Map Style</DropdownMenuLabel>
            <DropdownMenuSeparator className="border-border" />
            <DropdownMenuItem 
              onClick={() => onStyleChange('tactical')}
              className={`text-xs focus:bg-muted cursor-pointer justify-between ${mapStyle === 'tactical' ? 'text-primary font-bold' : ''}`}
            >
              Tactical Dark
              {mapStyle === 'tactical' && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => onStyleChange('dark')}
              className={`text-xs focus:bg-muted cursor-pointer justify-between ${mapStyle === 'dark' ? 'text-primary font-bold' : ''}`}
            >
              Standard Dark
              {mapStyle === 'dark' && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => onStyleChange('light')}
              className={`text-xs focus:bg-muted cursor-pointer justify-between ${mapStyle === 'light' ? 'text-primary font-bold' : ''}`}
            >
              Light Map
              {mapStyle === 'light' && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => onStyleChange('satellite')}
              className={`text-xs focus:bg-muted cursor-pointer justify-between ${mapStyle === 'satellite' ? 'text-primary font-bold' : ''}`}
            >
              Satellite Imagery
              {mapStyle === 'satellite' && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};
