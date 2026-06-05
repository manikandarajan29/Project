import { useState, useEffect, useCallback, useRef } from 'react';
import type { TelemetryEntry, FleetAssetStatus } from '@workspace/api-client-react';

export type WebSocketMessage = 
  | { type: 'FLEET_SNAPSHOT', data: FleetAssetStatus[] }
  | { type: 'TELEMETRY_UPDATE', data: TelemetryEntry & { statusState: string } }
  | { type: 'COMMAND_OVERRIDE', data: { droneId: string, actionVector: string, executionStatus: string } };

export function useWebsocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<WebSocketMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const connect = () => {
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        setIsConnected(true);
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WebSocketMessage;
          setMessages(prev => [data, ...prev].slice(0, 100)); // keep last 100 messages
        } catch (err) {
          console.error('Failed to parse websocket message', err);
        }
      };
      
      ws.onclose = () => {
        setIsConnected(false);
        setTimeout(connect, 3000);
      };
      
      ws.onerror = (err) => {
        console.error('WebSocket error', err);
      };
      
      wsRef.current = ws;
    };
    
    connect();
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return { isConnected, messages };
}
