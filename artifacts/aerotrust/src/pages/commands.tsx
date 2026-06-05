import { useState } from "react";
import { useListSessions, useListDrones, useTriggerCommandOverride } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Terminal, KeyRound, AlertOctagon, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function CommandsPage() {
  const { data: drones } = useListDrones();
  const { data: sessions } = useListSessions();
  const triggerCommand = useTriggerCommandOverride();
  const { toast } = useToast();

  const [droneId, setDroneId] = useState("");
  const [actionVector, setActionVector] = useState("RETURN_TO_HOME");
  const [primaryToken, setPrimaryToken] = useState("");
  const [cosignToken, setCosignToken] = useState("");
  
  const [auditLog, setAuditLog] = useState<Array<{time: string, msg: string, status: string}>>([]);

  const activeSessions = sessions?.filter(s => s.statusState === 'IN_FLIGHT' || s.statusState === 'ANOMALY') || [];
  const activeSession = activeSessions.find(s => s.droneId === droneId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!droneId || !activeSession) {
      toast({ title: "Error", description: "Select a drone with an active flight session.", variant: "destructive" });
      return;
    }
    
    if (!primaryToken || !cosignToken) {
      toast({ title: "Authorization Required", description: "Dual signatures are required for override.", variant: "destructive" });
      return;
    }

    triggerCommand.mutate(
      { 
        data: {
          droneId,
          sessionId: activeSession.id,
          actionVector: actionVector as any,
          primaryAuthToken: primaryToken,
          coSigningAuthToken: cosignToken
        }
      },
      {
        onSuccess: (res) => {
          toast({ title: "Command Accepted", description: `Override vector ${actionVector} executing.` });
          setAuditLog(prev => [{ time: new Date().toISOString(), msg: `CMD:${actionVector} > DRONE:${droneId.substring(0,8)}`, status: 'SUCCESS' }, ...prev]);
          setPrimaryToken("");
          setCosignToken("");
        },
        onError: (err: any) => {
          const errMsg = err?.message || "Invalid authorization signatures.";
          toast({ title: "Command Rejected", description: errMsg, variant: "destructive" });
          setAuditLog(prev => [{ time: new Date().toISOString(), msg: `CMD:${actionVector} REJECTED`, status: 'FAILED' }, ...prev]);
        }
      }
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-foreground mb-1 flex items-center gap-3">
          <Terminal className="w-8 h-8 text-primary" />
          Command Override
        </h1>
        <p className="text-muted-foreground font-mono text-sm">Emergency tactical interventions requiring dual-signature authorization</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-destructive/30 bg-card/50 shadow-[0_0_15px_rgba(220,38,38,0.05)]">
          <CardHeader className="border-b border-border pb-4 bg-destructive/5">
            <CardTitle className="font-mono text-destructive flex items-center gap-2">
              <AlertOctagon className="w-5 h-5" />
              OVERRIDE PROTOCOL
            </CardTitle>
            <CardDescription className="font-mono text-xs">Execute emergency commands on active assets.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label className="font-mono text-xs text-muted-foreground">TARGET ASSET (ACTIVE SESSIONS ONLY)</Label>
                <Select value={droneId} onValueChange={setDroneId}>
                  <SelectTrigger className="font-mono border-border bg-black/40">
                    <SelectValue placeholder="Select target..." />
                  </SelectTrigger>
                  <SelectContent>
                    {activeSessions.map(session => {
                      const d = drones?.find(d => d.id === session.droneId);
                      return (
                        <SelectItem key={session.droneId} value={session.droneId} className="font-mono">
                          {session.droneId.substring(0,8)} {d ? `(${d.modelType})` : ''} - Sess #{session.id}
                        </SelectItem>
                      );
                    })}
                    {activeSessions.length === 0 && (
                      <SelectItem value="none" disabled>NO ACTIVE FLIGHTS</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="font-mono text-xs text-muted-foreground">ACTION VECTOR</Label>
                <Select value={actionVector} onValueChange={setActionVector}>
                  <SelectTrigger className="font-mono border-border bg-black/40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RETURN_TO_HOME" className="font-mono text-primary">RETURN TO HOME</SelectItem>
                    <SelectItem value="LOITER" className="font-mono text-accent">LOITER IN PLACE</SelectItem>
                    <SelectItem value="EMERGENCY_LAND" className="font-mono text-destructive">EMERGENCY LAND</SelectItem>
                    <SelectItem value="TERMINATE_FLIGHT" className="font-mono text-destructive font-bold">TERMINATE FLIGHT (KILL MOTOR)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="p-4 border border-destructive/20 bg-destructive/5 rounded-md space-y-4">
                <div className="flex items-center gap-2 text-destructive font-mono text-xs font-bold uppercase mb-2">
                  <KeyRound className="w-4 h-4" />
                  Dual Signature Authorization Required
                </div>
                
                <div className="space-y-2">
                  <Label className="font-mono text-[10px] text-muted-foreground">PRIMARY COMMANDER TOKEN (hint: admin-token-1)</Label>
                  <Input 
                    type="password" 
                    className="font-mono font-bold tracking-widest bg-black/50 border-destructive/30 focus-visible:ring-destructive" 
                    value={primaryToken}
                    onChange={e => setPrimaryToken(e.target.value)}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label className="font-mono text-[10px] text-muted-foreground">CO-SIGNING OFFICER TOKEN (hint: cosign-token-1)</Label>
                  <Input 
                    type="password" 
                    className="font-mono font-bold tracking-widest bg-black/50 border-destructive/30 focus-visible:ring-destructive" 
                    value={cosignToken}
                    onChange={e => setCosignToken(e.target.value)}
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                variant={actionVector.includes('TERMINATE') ? 'destructive' : 'default'}
                className="w-full font-mono font-bold tracking-widest"
                disabled={triggerCommand.isPending || !droneId}
              >
                {triggerCommand.isPending ? "VERIFYING SIGNATURES..." : "EXECUTE OVERRIDE"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border bg-card/50">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="font-mono text-sm flex items-center gap-2">
              <Terminal className="w-4 h-4" />
              OVERRIDE AUDIT LOG
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="font-mono text-xs flex flex-col h-[400px] overflow-auto bg-black/40 p-4 gap-2">
              {auditLog.map((log, i) => (
                <div key={i} className="flex flex-col border-b border-border/50 pb-2">
                  <div className="text-muted-foreground text-[10px]">{new Date(log.time).toLocaleTimeString()}</div>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-foreground">{log.msg}</span>
                    {log.status === 'SUCCESS' ? (
                      <span className="text-chart-4 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> AUTH_OK</span>
                    ) : (
                      <span className="text-destructive flex items-center gap-1"><AlertOctagon className="w-3 h-3"/> REJECTED</span>
                    )}
                  </div>
                </div>
              ))}
              {auditLog.length === 0 && (
                <div className="text-muted-foreground/50 h-full flex items-center justify-center">
                  AWAITING COMMAND EXECUTION...
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
