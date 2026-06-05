import { useState } from "react";
import { useListAlerts, useResolveAlert, getListAlertsQueryKey, useGetFleetSummary } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ShieldCheck, Filter } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export default function AlertsPage() {
  const [filter, setFilter] = useState<string>("unresolved");
  
  const queryParams = filter === "all" ? {} : filter === "resolved" ? { resolved: true } : { resolved: false };
  const { data: alerts, isLoading } = useListAlerts(queryParams, { query: { refetchInterval: 3000 } });
  const { data: summary } = useGetFleetSummary({ query: { refetchInterval: 5000 } });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-destructive mb-1 flex items-center gap-3">
            <ShieldAlert className="w-8 h-8" />
            Security Alerts
          </h1>
          <p className="text-muted-foreground font-mono text-sm">Threat detection event logs and incident response</p>
        </div>

        <div className="flex items-center gap-4 bg-card/50 border border-border p-1 rounded-md">
          <Filter className="w-4 h-4 text-muted-foreground ml-2" />
          <ToggleGroup type="single" value={filter} onValueChange={(v) => v && setFilter(v)}>
            <ToggleGroupItem value="all" className="font-mono text-xs px-3">ALL</ToggleGroupItem>
            <ToggleGroupItem value="unresolved" className="font-mono text-xs px-3">
              UNRESOLVED 
              {summary?.alertsUnresolved ? <Badge variant="destructive" className="ml-2 h-4 px-1 rounded-sm text-[8px]">{summary.alertsUnresolved}</Badge> : null}
            </ToggleGroupItem>
            <ToggleGroupItem value="resolved" className="font-mono text-xs px-3">RESOLVED</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {isLoading ? (
          <div className="text-center py-12 font-mono text-muted-foreground animate-pulse">SCANNING THREAT LOGS...</div>
        ) : alerts?.length === 0 ? (
          <div className="text-center py-12 font-mono text-muted-foreground flex flex-col items-center">
            <ShieldCheck className="w-12 h-12 mb-4 opacity-20" />
            NO ALERTS MATCHING CRITERIA
          </div>
        ) : (
          alerts?.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))
        )}
      </div>
    </div>
  );
}

function AlertCard({ alert }: { alert: any }) {
  const resolveAlert = useResolveAlert();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleResolve = () => {
    resolveAlert.mutate(
      { id: alert.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey() });
          toast({ title: "Alert Resolved", description: `Incident ${alert.id} marked as resolved.` });
        }
      }
    );
  };

  const getSeverityStyles = (severity: string) => {
    if (alert.resolved) return "border-muted bg-muted/10 text-muted-foreground";
    switch(severity) {
      case 'CRITICAL': return "border-destructive bg-destructive/10 text-destructive";
      case 'HIGH': return "border-destructive/70 bg-destructive/5 text-destructive";
      case 'MEDIUM': return "border-accent bg-accent/10 text-accent";
      case 'LOW': return "border-primary bg-primary/10 text-primary";
      default: return "border-border bg-card text-foreground";
    }
  };

  const styles = getSeverityStyles(alert.severity);

  return (
    <Card className={`border ${styles} transition-all`}>
      <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-3">
            <Badge variant="outline" className={`font-mono text-[10px] ${alert.resolved ? 'border-muted-foreground text-muted-foreground' : ''}`}>
              {alert.severity}
            </Badge>
            <span className="font-mono text-sm font-bold tracking-tight">
              {alert.alertType.replace(/_/g, ' ')}
            </span>
            {alert.resolved && <Badge variant="secondary" className="font-mono text-[10px] bg-muted">RESOLVED</Badge>}
          </div>
          <p className={`font-mono text-xs ${alert.resolved ? 'text-muted-foreground' : 'text-foreground/90'}`}>
            {alert.message}
          </p>
          <div className="flex flex-wrap gap-4 font-mono text-[10px] text-muted-foreground pt-1">
            <span>ASSET: {alert.droneId.substring(0,8)}</span>
            {alert.sessionId && <span>SESSION: #{alert.sessionId}</span>}
            <span>TIME: {new Date(alert.createdAt).toLocaleString()}</span>
          </div>
        </div>
        
        {!alert.resolved && (
          <Button 
            variant="outline" 
            className="font-mono text-xs shrink-0 border-primary text-primary hover:bg-primary hover:text-primary-foreground"
            onClick={handleResolve}
            disabled={resolveAlert.isPending}
          >
            ACKNOWLEDGE & RESOLVE
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
