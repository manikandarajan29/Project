import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useGetFleetStatus, useGetFleetSummary, useListAlerts } from "@workspace/api-client-react";
import { useWebsocket } from "@/hooks/use-websocket";
import { ShieldAlert, Crosshair, Map, Activity, TriangleAlert } from "lucide-react";
import { InteractiveMap } from "@/components/map/InteractiveMap";

export default function DashboardPage() {
  const { data: fleetSummary } = useGetFleetSummary({ query: { refetchInterval: 1000 } });
  const { data: fleetStatus } = useGetFleetStatus({ query: { refetchInterval: 1000 } });
  const { data: alerts } = useListAlerts({ resolved: false }, { query: { refetchInterval: 2000 } });
  const { messages } = useWebsocket();
  const [selectedDroneId, setSelectedDroneId] = useState<string | null>(null);

  // Filter telemetry messages
  const telemetryLog = useMemo(() => {
    return messages.filter(m => m.type === 'TELEMETRY_UPDATE').slice(0, 50);
  }, [messages]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-foreground mb-1">Global Fleet Status</h1>
        <p className="text-muted-foreground font-mono text-sm">Real-time surveillance & threat detection</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <SummaryCard title="Total Assets" value={fleetSummary?.total ?? 0} />
        <SummaryCard title="Active" value={fleetSummary?.active ?? 0} valueColor="text-primary" />
        <SummaryCard title="Anomalies" value={fleetSummary?.anomaly ?? 0} valueColor={fleetSummary?.anomaly ? "text-accent animate-pulse" : "text-muted-foreground"} />
        <SummaryCard title="Disconnected" value={fleetSummary?.disconnected ?? 0} valueColor={fleetSummary?.disconnected ? "text-destructive" : "text-muted-foreground"} />
        <SummaryCard title="Mesh Fallback" value={fleetSummary?.meshFallback ?? 0} valueColor={fleetSummary?.meshFallback ? "text-orange-500" : "text-muted-foreground"} />
        <SummaryCard title="Active Threats" value={fleetSummary?.alertsUnresolved ?? 0} valueColor={fleetSummary?.alertsUnresolved ? "text-destructive animate-pulse" : "text-muted-foreground"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tactical Map */}
        <Card className="lg:col-span-2 border-border bg-card/50 backdrop-blur">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="font-mono text-sm flex items-center gap-2">
              <Map className="w-4 h-4 text-primary" />
              TACTICAL THEATER OVERVIEW
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 relative aspect-video overflow-hidden">
            <InteractiveMap onDroneSelect={setSelectedDroneId} />
          </CardContent>
        </Card>

        {/* Telemetry & Alerts sidebar */}
        <div className="space-y-6 flex flex-col">
          {/* Active Alerts */}
          <Card className="flex-1 flex flex-col border-destructive/50 bg-destructive/5">
            <CardHeader className="border-b border-border pb-3 bg-card/50">
              <CardTitle className="font-mono text-sm flex items-center gap-2 text-destructive">
                <ShieldAlert className="w-4 h-4" />
                ACTIVE THREATS
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-auto max-h-[300px]">
              {alerts && alerts.length > 0 ? (
                <div className="divide-y divide-border">
                  {alerts.slice(0, 5).map(alert => (
                    <div key={alert.id} className="p-3 bg-card/30 hover:bg-card/50 transition-colors">
                      <div className="flex justify-between items-start mb-1">
                        <Badge variant={alert.severity === 'CRITICAL' ? 'destructive' : alert.severity === 'HIGH' ? 'destructive' : 'secondary'} className="font-mono text-[10px]">
                          {alert.severity}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground font-mono">{new Date(alert.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <div className="font-mono text-xs font-bold text-foreground mb-1">{alert.alertType.replace('_', ' ')}</div>
                      <div className="font-mono text-[10px] text-muted-foreground truncate">{alert.droneId}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full p-6 text-muted-foreground">
                  <ShieldAlert className="w-8 h-8 mb-2 opacity-20" />
                  <span className="text-xs font-mono">NO ACTIVE THREATS</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Telemetry Stream */}
          <Card className="flex-1 flex flex-col border-border bg-card/50">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="font-mono text-sm flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                LIVE TELEMETRY
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-hidden relative min-h-[250px]">
              <div className="absolute inset-0 overflow-hidden">
                <div className="flex flex-col font-mono text-[10px] p-2 gap-1 font-mono tracking-tighter">
                  {telemetryLog.map((msg, i) => (
                    <div key={i} className="flex gap-2 text-muted-foreground opacity-80 animate-in fade-in slide-in-from-top-1">
                      <span className="text-primary/70">{new Date(msg.data.timestamp).toISOString().split('T')[1].replace('Z', '')}</span>
                      <span className="truncate flex-1">
                        ID:{msg.data.flightSessionId} LAT:{msg.data.latitude?.toFixed(4)} LON:{msg.data.longitude?.toFixed(4)} ALT:{msg.data.altitudeGps?.toFixed(1)}
                      </span>
                    </div>
                  ))}
                  {telemetryLog.length === 0 && (
                    <div className="text-muted-foreground/50 p-4 text-center w-full">Awaiting signal...</div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, valueColor = "text-foreground" }: { title: string, value: number | string, valueColor?: string }) {
  return (
    <Card className="border-border bg-card/50 backdrop-blur">
      <CardContent className="p-4 flex flex-col justify-center h-full">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
        <p className={`text-2xl font-mono font-bold ${valueColor}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
