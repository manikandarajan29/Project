import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';

// -----------------------------------------------------------------------------
// Mocks for Leaflet and React-Leaflet
// -----------------------------------------------------------------------------
vi.mock('leaflet', () => {
  const L = {
    divIcon: vi.fn().mockImplementation((opts) => ({ options: opts })),
    Icon: {
      Default: {
        prototype: {},
        mergeOptions: vi.fn(),
      },
    },
    latLngBounds: vi.fn().mockImplementation(() => ({
      extend: vi.fn(),
    })),
    markerClusterGroup: vi.fn().mockImplementation(() => ({
      addLayer: vi.fn(),
      removeLayer: vi.fn(),
      clearLayers: vi.fn(),
    })),
  };
  return {
    default: L,
    ...L,
  };
});

vi.mock('leaflet.markercluster', () => {
  return {};
});

let shouldMapContainerThrow = false;

const mockMap = {
  setView: vi.fn(),
  getZoom: () => 10,
  getBounds: () => ({
    getNorth: () => 37.8,
    getSouth: () => 37.7,
    getEast: () => -122.4,
    getWest: () => -122.5,
  }),
  fitBounds: vi.fn(),
  addLayer: vi.fn(),
  removeLayer: vi.fn(),
};

vi.mock('react-leaflet', () => {
  return {
    MapContainer: ({ children }: any) => {
      if (shouldMapContainerThrow) {
        throw new Error('Mock Leaflet Map Container initialization error');
      }
      return <div data-testid="map-container">{children}</div>;
    },
    TileLayer: (props: any) => <div data-testid="tile-layer" data-url={props.url} />,
    Polyline: (props: any) => <div data-testid="polyline" data-positions={JSON.stringify(props.positions)} />,
    Circle: (props: any) => <div data-testid="circle" data-center={JSON.stringify(props.center)} />,
    Marker: ({ children, position }: any) => (
      <div data-testid="marker" data-position={JSON.stringify(position)}>
        {children}
      </div>
    ),
    Popup: ({ children }: any) => <div data-testid="popup">{children}</div>,
    Tooltip: ({ children }: any) => <div data-testid="tooltip">{children}</div>,
    useMap: () => mockMap,
    useMapEvents: () => {},
  };
});

const mockFleetStatus = [
  {
    droneId: 'drone-1',
    modelType: 'AeroX-500',
    latestLat: 37.7749,
    latestLon: -122.4194,
    altitudeGps: 120,
    safetyStatus: 'VALID',
    anomalyScore: 0.15,
    lastSeen: '2026-06-04T00:00:00.000Z',
  },
];

const mockWebsocketResult = {
  isConnected: true,
  messages: [],
};

// Mock api client queries
vi.mock('@workspace/api-client-react', () => {
  return {
    useGetFleetStatus: () => ({
      data: mockFleetStatus,
      error: null,
    }),
  };
});

// Mock websocket hooks
vi.mock('@/hooks/use-websocket', () => {
  return {
    useWebsocket: () => mockWebsocketResult,
  };
});

// Mock useToast hook
vi.mock('@/hooks/use-toast', () => {
  return {
    useToast: () => ({
      toast: vi.fn(),
    }),
    toast: vi.fn(),
  };
});

// Import component under test
import { InteractiveMap } from './InteractiveMap';

describe('InteractiveMap Component', () => {
  it('should render the map container and tile layer with default styles', () => {
    render(<InteractiveMap />);

    // Assert MapContainer rendered
    const map = screen.getByTestId('map-container');
    expect(map).toBeInTheDocument();

    // Assert default TileLayer URL (tactical dark theme basemap)
    const tileLayer = screen.getByTestId('tile-layer');
    expect(tileLayer).toBeInTheDocument();
    expect(tileLayer.getAttribute('data-url')).toContain('dark_all');
  });

  it('should display the legend showing drone states and link status', () => {
    render(<InteractiveMap />);

    // Check legend titles and links
    expect(screen.getByText('Theater Link')).toBeInTheDocument();
    expect(screen.getByText('ONLINE')).toBeInTheDocument();
    expect(screen.getByText('VALID (Secure Telemetry)')).toBeInTheDocument();
  });

  it('should show map controls when showControls prop is true', () => {
    render(<InteractiveMap showControls={true} />);

    // Check presence of zoom buttons
    const zoomInBtn = screen.getByTitle('Zoom In');
    const zoomOutBtn = screen.getByTitle('Zoom Out');
    const fitAllBtn = screen.getByTitle('Fit All Drones');

    expect(zoomInBtn).toBeInTheDocument();
    expect(zoomOutBtn).toBeInTheDocument();
    expect(fitAllBtn).toBeInTheDocument();
  });

  it('should render markers for active drones from the fleet query', () => {
    render(<InteractiveMap />);

    // Confirm that the drone-1 marker coordinates are rendered
    const marker = screen.getByTestId('marker');
    expect(marker).toBeInTheDocument();
    expect(marker.getAttribute('data-position')).toContain('[37.7749,-122.4194]');
  });

  it('should support collapsing and expanding the legend panel', () => {
    render(<InteractiveMap />);

    // Legend initially expanded
    expect(screen.getByText('Asset Status Legend')).toBeInTheDocument();

    // Click collapse
    const collapseBtn = screen.getByTestId('collapse-legend-btn');
    fireEvent.click(collapseBtn);

    // Legend should be collapsed
    expect(screen.queryByText('Asset Status Legend')).not.toBeInTheDocument();
    expect(screen.getByTestId('expand-legend-btn')).toBeInTheDocument();

    // Click expand
    const expandBtn = screen.getByTestId('expand-legend-btn');
    fireEvent.click(expandBtn);

    // Legend should be expanded again
    expect(screen.getByText('Asset Status Legend')).toBeInTheDocument();
  });

  it('should render the fullscreen button and request fullscreen on click', () => {
    // Mock Element.prototype.requestFullscreen and Document.prototype.exitFullscreen
    const requestFullscreenMock = vi.fn().mockImplementation(() => Promise.resolve());
    const exitFullscreenMock = vi.fn().mockImplementation(() => Promise.resolve());
    
    Element.prototype.requestFullscreen = requestFullscreenMock;
    document.exitFullscreen = exitFullscreenMock;

    render(<InteractiveMap showControls={true} />);

    const fullscreenBtn = screen.getByTestId('fullscreen-btn');
    expect(fullscreenBtn).toBeInTheDocument();
    expect(fullscreenBtn.getAttribute('title')).toBe('Enter Fullscreen');

    fireEvent.click(fullscreenBtn);

    expect(requestFullscreenMock).toHaveBeenCalled();
  });

  describe('Map Initialization and Error Fallback', () => {
    beforeEach(() => {
      shouldMapContainerThrow = false;
      vi.useFakeTimers();
    });

    afterEach(() => {
      shouldMapContainerThrow = false;
      vi.useRealTimers();
    });

    it('should retry initialization on failure with exponential backoff and display fallback grid after 3 attempts', () => {
      shouldMapContainerThrow = true;
      render(<InteractiveMap />);

      // Initially, attempt 1 fails. We show the retrying UI (5s backoff).
      expect(screen.getByTestId('retry-loader-ui')).toBeInTheDocument();
      expect(screen.getByText('Attempt 1 of 3 failed.')).toBeInTheDocument();
      expect(screen.getByText(/Retrying in 5 seconds/)).toBeInTheDocument();

      // Tick 5 seconds to trigger retry 2
      act(() => {
        vi.advanceTimersByTime(5000);
      });

      // Attempt 2 fails. We show the retrying UI (10s backoff).
      expect(screen.getByText('Attempt 2 of 3 failed.')).toBeInTheDocument();
      expect(screen.getByText(/Retrying in 10 seconds/)).toBeInTheDocument();

      // Tick 10 seconds to trigger retry 3
      act(() => {
        vi.advanceTimersByTime(10000);
      });

      // Attempt 3 fails. We show the retrying UI (20s backoff).
      expect(screen.getByText('Attempt 3 of 3 failed.')).toBeInTheDocument();
      expect(screen.getByText(/Retrying in 20 seconds/)).toBeInTheDocument();

      // Tick 20 seconds to trigger final failure
      act(() => {
        vi.advanceTimersByTime(20000);
      });

      // All 3 retries exhausted. Displays Fallback Radar Grid View.
      expect(screen.queryByTestId('retry-loader-ui')).not.toBeInTheDocument();
      expect(screen.getByTestId('fallback-grid-view')).toBeInTheDocument();
      expect(screen.getByText('⚠️ FALLBACK RADAR GRID MODE (MAP ENGINE OFFLINE)')).toBeInTheDocument();
    });

    it('should display active drones, support selection and retry button in fallback grid mode', () => {
      shouldMapContainerThrow = true;
      render(<InteractiveMap />);

      // Fast-forward through all 3 retries step-by-step
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      act(() => {
        vi.advanceTimersByTime(20000);
      });

      // Confirm fallback view is rendered
      expect(screen.getByTestId('fallback-grid-view')).toBeInTheDocument();

      // Confirm drone-1 from mocked query is rendered on fallback grid
      const marker = screen.getByTestId('fallback-marker-drone-1');
      expect(marker).toBeInTheDocument();

      // Click to open popup
      fireEvent.click(marker);
      expect(screen.getByTestId('fallback-popup')).toBeInTheDocument();
      expect(screen.getByText('drone-1')).toBeInTheDocument();

      // Test manual retry button
      shouldMapContainerThrow = false; // Reset error flag
      const retryBtn = screen.getByTestId('retry-map-btn');
      fireEvent.click(retryBtn);

      // Re-renders map container successfully
      expect(screen.queryByTestId('fallback-grid-view')).not.toBeInTheDocument();
      expect(screen.getByTestId('map-container')).toBeInTheDocument();
    });
  });
});
