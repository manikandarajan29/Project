import { useState } from "react";
import { useListSessions, useListDrones, useCreateSession, useUpdateSession, getListSessionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Activity, Play, Square, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function SessionsPage() {
  const { data: sessions, isLoading } = useListSessions();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-foreground mb-1">Flight Sessions</h1>
          <p className="text-muted-foreground font-mono text-sm">Monitor and manage active flight telemetry logs</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono gap-2">
              <Play className="w-4 h-4" />
              DISPATCH FLIGHT
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border bg-card">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary flex items-center gap-2">
                <Activity className="w-4 h-4" />
                DISPATCH NEW FLIGHT SESSION
              </DialogTitle>
            </DialogHeader>
            <CreateSessionForm onSuccess={() => setIsCreateOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-border bg-card/50 backdrop-blur">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-card">
              <TableRow className="hover:bg-transparent border-border">
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">SESSION ID</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">ASSET ID</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">STATUS</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">CREATED</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground text-right">CONTROLS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground font-mono">
                    FETCHING FLIGHT LOGS...
                  </TableCell>
                </TableRow>
              ) : sessions?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground font-mono">
                    NO FLIGHT SESSIONS RECORDED
                  </TableCell>
                </TableRow>
              ) : (
                sessions?.map((session) => (
                  <TableRow key={session.id} className="border-border hover:bg-white/5 transition-colors">
                    <TableCell className="font-mono text-xs font-bold text-foreground">
                      #{session.id.toString().padStart(6, '0')}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {session.droneId.substring(0, 8)}...
                    </TableCell>
                    <TableCell>
                      <SessionStatusBadge status={session.statusState} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {new Date(session.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <SessionActions session={session} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function SessionStatusBadge({ status }: { status: string }) {
  let colorClass = "";
  switch (status) {
    case "SCHEDULED": colorClass = "border-muted-foreground text-muted-foreground bg-muted"; break;
    case "IN_FLIGHT": colorClass = "border-primary text-primary bg-primary/10 animate-pulse"; break;
    case "COMPLETED": colorClass = "border-chart-4 text-chart-4 bg-chart-4/10"; break;
    case "ABORTED": colorClass = "border-destructive text-destructive bg-destructive/10"; break;
    case "ANOMALY": colorClass = "border-accent text-accent bg-accent/10"; break;
  }
  return (
    <Badge variant="outline" className={`font-mono text-[10px] ${colorClass}`}>
      {status.replace('_', ' ')}
    </Badge>
  );
}

function SessionActions({ session }: { session: any }) {
  const updateSession = useUpdateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleStatusChange = (newStatus: any) => {
    updateSession.mutate(
      { id: session.id, data: { statusState: newStatus } as any },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
          toast({ title: "Session Updated", description: `Session status changed to ${newStatus}` });
        }
      }
    );
  };

  const isActive = session.statusState === 'SCHEDULED' || session.statusState === 'IN_FLIGHT';

  return (
    <div className="flex justify-end gap-2">
      {session.statusState === 'SCHEDULED' && (
        <Button size="sm" variant="outline" className="h-8 font-mono text-xs text-primary hover:text-primary hover:bg-primary/10" onClick={() => handleStatusChange('IN_FLIGHT')}>
          <Play className="w-3 h-3 mr-1" /> LAUNCH
        </Button>
      )}
      {session.statusState === 'IN_FLIGHT' && (
        <>
          <Button size="sm" variant="outline" className="h-8 font-mono text-xs text-chart-4 hover:text-chart-4 hover:bg-chart-4/10" onClick={() => handleStatusChange('COMPLETED')}>
            <Square className="w-3 h-3 mr-1" /> LAND
          </Button>
          <Button size="sm" variant="outline" className="h-8 font-mono text-xs text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleStatusChange('ABORTED')}>
            <AlertTriangle className="w-3 h-3 mr-1" /> ABORT
          </Button>
        </>
      )}
      {!isActive && (
        <span className="font-mono text-xs text-muted-foreground">TERMINATED</span>
      )}
    </div>
  );
}

function CreateSessionForm({ onSuccess }: { onSuccess: () => void }) {
  const { data: drones } = useListDrones();
  const createSession = useCreateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [droneId, setDroneId] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!droneId) return;
    
    createSession.mutate(
      { data: { droneId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
          toast({ title: "Flight Dispatched", description: "New flight session scheduled." });
          onSuccess();
        }
      }
    );
  };

  const activeDrones = drones?.filter(d => d.registrationStatus === 'ACTIVE') || [];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label className="font-mono text-xs">SELECT ASSET</Label>
        <Select value={droneId} onValueChange={setDroneId}>
          <SelectTrigger className="font-mono">
            <SelectValue placeholder="Select active drone" />
          </SelectTrigger>
          <SelectContent>
            {activeDrones.map(drone => (
              <SelectItem key={drone.id} value={drone.id} className="font-mono">
                {drone.id.substring(0,8)} - {drone.modelType}
              </SelectItem>
            ))}
            {activeDrones.length === 0 && (
              <SelectItem value="none" disabled>NO ACTIVE DRONES</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>
      <div className="pt-4">
        <Button type="submit" className="font-mono w-full" disabled={!droneId || createSession.isPending}>
          INITIALIZE FLIGHT PROTOCOL
        </Button>
      </div>
    </form>
  );
}
