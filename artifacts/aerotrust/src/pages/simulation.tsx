import { useState, useEffect } from "react";
import { useListSessions, useListDrones, useStartAttackSimulation, useStopAttackSimulation } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Zap, Shield, Bug, ActivitySquare, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SimulationPage() {
  const { data: sessions } = useListSessions();
  const { data: drones } = useListDrones();
  const startSimulation = useStartAttackSimulation();
  const stopSimulation = useStopAttackSimulation();
  const { toast } = useToast();

  const [droneId, setDroneId] = useState("");
  const [attackType, setAttackType] = useState("GPS_SPOOF");
  const [activeAttacks, setActiveAttacks] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("active_drone_attacks");
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Only show drones that have active sessions
  const activeSessions = sessions?.filter(s => s.statusState === 'IN_FLIGHT' || s.statusState === 'ANOMALY') || [];

  // Prune any attacks for drones that are no longer in active flight
  useEffect(() => {
    if (!sessions) return;
    const activeDroneIds = new Set(
      sessions
        .filter(s => s.statusState === 'IN_FLIGHT' || s.statusState === 'ANOMALY')
        .map(s => s.droneId)
    );

    let needsUpdate = false;
    const nextActiveAttacks = { ...activeAttacks };
    for (const id of Object.keys(nextActiveAttacks)) {
      if (!activeDroneIds.has(id)) {
        delete nextActiveAttacks[id];
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      setActiveAttacks(nextActiveAttacks);
      try {
        localStorage.setItem("active_drone_attacks", JSON.stringify(nextActiveAttacks));
      } catch (e) {
        console.error("Failed to save active attacks to localStorage", e);
      }
    }
  }, [sessions, activeAttacks]);

  const handleStart = () => {
    if (!droneId) return;
    
    startSimulation.mutate(
      { data: { droneId, attackType: attackType as any } },
      {
        onSuccess: () => {
          setActiveAttacks(prev => {
            const next = {...prev, [droneId]: attackType};
            try {
              localStorage.setItem("active_drone_attacks", JSON.stringify(next));
            } catch (e) {
              console.error(e);
            }
            return next;
          });
          toast({ title: "Simulation Started", description: `${attackType} vector injected into drone stream.` });
        }
      }
    );
  };

  const handleStop = (targetDroneId: string) => {
    stopSimulation.mutate(
      { data: { droneId: targetDroneId } },
      {
        onSuccess: () => {
          setActiveAttacks(prev => {
            const next = {...prev};
            delete next[targetDroneId];
            try {
              localStorage.setItem("active_drone_attacks", JSON.stringify(next));
            } catch (e) {
              console.error(e);
            }
            return next;
          });
          toast({ title: "Simulation Stopped", description: "Normal telemetry restored." });
        }
      }
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-accent mb-1 flex items-center gap-3">
          <Zap className="w-8 h-8" />
          Attack Simulation Lab
        </h1>
        <p className="text-muted-foreground font-mono text-sm">Inject controlled anomalies to demonstrate AeroTrust detection capabilities</p>
      </div>

      {Object.keys(activeAttacks).length > 0 && (
        <div className="bg-destructive/20 border border-destructive text-destructive font-mono p-4 rounded-md flex items-center justify-center gap-4 animate-pulse">
          <AlertTriangle className="w-6 h-6" />
          <span className="font-bold tracking-widest text-lg">ATTACK SIMULATION ACTIVE</span>
          <AlertTriangle className="w-6 h-6" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border bg-card/50">
          <CardHeader className="border-b border-border pb-4 bg-black/20">
            <CardTitle className="font-mono text-sm flex items-center gap-2">
              <Bug className="w-4 h-4 text-accent" />
              INJECT ANOMALY
            </CardTitle>
            <CardDescription className="font-mono text-xs">Select target and attack vector.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="space-y-2">
              <Label className="font-mono text-xs text-muted-foreground">TARGET ASSET (MUST BE IN FLIGHT)</Label>
              <Select value={droneId} onValueChange={setDroneId}>
                <SelectTrigger className="font-mono border-border">
                  <SelectValue placeholder="Select active flight..." />
                </SelectTrigger>
                <SelectContent>
                  {activeSessions.map(session => {
                    const d = drones?.find(d => d.id === session.droneId);
                    return (
                      <SelectItem key={session.droneId} value={session.droneId} className="font-mono">
                        {session.droneId.substring(0,8)} - Sess #{session.id}
                      </SelectItem>
                    );
                  })}
                  {activeSessions.length === 0 && (
                    <SelectItem value="none" disabled>NO ACTIVE FLIGHTS AVAILABLE</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="font-mono text-xs text-muted-foreground">ATTACK VECTOR</Label>
              <Select value={attackType} onValueChange={setAttackType}>
                <SelectTrigger className="font-mono border-border h-16">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GPS_SPOOF" className="font-mono">
                    <div className="flex flex-col items-start py-1">
                      <span className="font-bold text-accent">GPS SPOOFING</span>
                      <span className="text-[10px] text-muted-foreground mt-1">Deviates coordinate stream rapidly from physics model.</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="REPLAY_ATTACK" className="font-mono">
                    <div className="flex flex-col items-start py-1">
                      <span className="font-bold text-accent">NONCE REPLAY ATTACK</span>
                      <span className="text-[10px] text-muted-foreground mt-1">Re-sends old telemetry packets to test crypto verification.</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="SIGNAL_JAM" className="font-mono">
                    <div className="flex flex-col items-start py-1">
                      <span className="font-bold text-accent">SIGNAL JAMMING</span>
                      <span className="text-[10px] text-muted-foreground mt-1">Drops telemetry packets to force mesh network fallback.</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button 
              className="w-full font-mono bg-accent text-accent-foreground hover:bg-accent/80 h-12"
              onClick={handleStart}
              disabled={!droneId || startSimulation.isPending || !!activeAttacks[droneId]}
            >
              <Zap className="w-4 h-4 mr-2" />
              INITIATE ATTACK SEQUENCE
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border bg-card/50">
          <CardHeader className="border-b border-border pb-4 bg-black/20">
            <CardTitle className="font-mono text-sm flex items-center gap-2">
              <ActivitySquare className="w-4 h-4 text-primary" />
              ACTIVE SIMULATIONS
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              {Object.entries(activeAttacks).map(([id, type]) => (
                <div key={id} className="p-4 border border-accent/30 bg-accent/5 rounded-md flex items-center justify-between">
                  <div>
                    <div className="font-mono text-xs font-bold text-accent mb-1">{type.replace('_', ' ')}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">ASSET: {id.substring(0,8)}</div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="font-mono text-xs border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                    onClick={() => handleStop(id)}
                    disabled={stopSimulation.isPending}
                  >
                    <Shield className="w-3 h-3 mr-2" />
                    RESTORE
                  </Button>
                </div>
              ))}

              {Object.keys(activeAttacks).length === 0 && (
                <div className="text-center py-12 font-mono text-muted-foreground flex flex-col items-center">
                  <Shield className="w-12 h-12 mb-4 opacity-20" />
                  NO ACTIVE ATTACK SIMULATIONS
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
