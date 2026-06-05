import { useState } from "react";
import { useListDrones, useRegisterDrone, useUpdateDrone, useDeleteDrone, getListDronesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Cpu, Plus, Edit2, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function DronesPage() {
  const { data: drones, isLoading } = useListDrones();
  const [isAddOpen, setIsAddOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-mono font-bold tracking-tight uppercase text-foreground mb-1">Drone Registry</h1>
          <p className="text-muted-foreground font-mono text-sm">Manage fleet assets and cryptographic identities</p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono gap-2">
              <Plus className="w-4 h-4" />
              REGISTER ASSET
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border bg-card">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                NEW DRONE REGISTRATION
              </DialogTitle>
            </DialogHeader>
            <DroneForm onSuccess={() => setIsAddOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-border bg-card/50 backdrop-blur">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-card">
              <TableRow className="hover:bg-transparent border-border">
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">ASSET ID</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">MODEL</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">TPM FINGERPRINT</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground">STATUS</TableHead>
                <TableHead className="font-mono text-xs font-bold text-muted-foreground text-right">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground font-mono">
                    INITIALIZING SECURE CONNECTION...
                  </TableCell>
                </TableRow>
              ) : drones?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground font-mono">
                    NO ASSETS REGISTERED
                  </TableCell>
                </TableRow>
              ) : (
                drones?.map((drone) => (
                  <TableRow key={drone.id} className="border-border hover:bg-white/5 transition-colors">
                    <TableCell className="font-mono text-xs font-bold text-foreground">
                      {drone.id.substring(0, 8)}...
                    </TableCell>
                    <TableCell className="font-mono text-xs">{drone.modelType}</TableCell>
                    <TableCell className="font-mono text-[10px] text-muted-foreground tracking-widest">
                      {drone.hardwareTpmId || "UNVERIFIED"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={drone.registrationStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DroneActions drone={drone} />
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

function StatusBadge({ status }: { status: string }) {
  let variant: "default" | "secondary" | "destructive" | "outline" = "outline";
  let colorClass = "";

  switch (status) {
    case "ACTIVE":
      colorClass = "border-primary text-primary bg-primary/10";
      break;
    case "INACTIVE":
      colorClass = "border-muted-foreground text-muted-foreground bg-muted";
      break;
    case "MAINTENANCE":
      colorClass = "border-accent text-accent bg-accent/10";
      break;
    case "DECOMMISSIONED":
      colorClass = "border-destructive text-destructive bg-destructive/10";
      break;
  }

  return (
    <Badge variant="outline" className={`font-mono text-[10px] ${colorClass}`}>
      {status}
    </Badge>
  );
}

function DroneActions({ drone }: { drone: any }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const deleteDrone = useDeleteDrone();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDelete = () => {
    if (confirm("CONFIRM ASSET DECOMMISSION & DELETION?")) {
      deleteDrone.mutate(
        { id: drone.id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListDronesQueryKey() });
            toast({ title: "Asset Decommissioned", description: `Drone ${drone.id.substring(0,8)} removed.` });
          },
          onError: () => {
            toast({ title: "Deletion Failed", description: "Could not remove asset.", variant: "destructive" });
          }
        }
      );
    }
  };

  return (
    <div className="flex justify-end gap-2">
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary">
            <Edit2 className="w-4 h-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="border-border bg-card">
          <DialogHeader>
            <DialogTitle className="font-mono text-primary">EDIT ASSET {drone.id.substring(0,8)}</DialogTitle>
          </DialogHeader>
          <DroneForm initialData={drone} onSuccess={() => setIsEditOpen(false)} />
        </DialogContent>
      </Dialog>
      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={handleDelete}>
        <Trash2 className="w-4 h-4" />
      </Button>
    </div>
  );
}

function DroneForm({ initialData, onSuccess }: { initialData?: any; onSuccess: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const registerDrone = useRegisterDrone();
  const updateDrone = useUpdateDrone();

  const [formData, setFormData] = useState({
    modelType: initialData?.modelType || "",
    hardwareTpmId: initialData?.hardwareTpmId || "",
    registrationStatus: initialData?.registrationStatus || "ACTIVE"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (initialData) {
      updateDrone.mutate(
        { id: initialData.id, data: formData as any },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListDronesQueryKey() });
            toast({ title: "Asset Updated", description: "Drone registry updated successfully." });
            onSuccess();
          }
        }
      );
    } else {
      registerDrone.mutate(
        { data: formData as any },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListDronesQueryKey() });
            toast({ title: "Asset Registered", description: "New drone added to registry." });
            onSuccess();
          }
        }
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label className="font-mono text-xs">MODEL TYPE</Label>
        <Input 
          className="font-mono" 
          value={formData.modelType} 
          onChange={(e) => setFormData({...formData, modelType: e.target.value})} 
          required 
          placeholder="e.g. DJI-M300, PX4-Custom"
        />
      </div>
      <div className="space-y-2">
        <Label className="font-mono text-xs">HARDWARE TPM ID</Label>
        <Input 
          className="font-mono text-xs" 
          value={formData.hardwareTpmId} 
          onChange={(e) => setFormData({...formData, hardwareTpmId: e.target.value})} 
          placeholder="Cryptographic fingerprint (optional)"
        />
      </div>
      <div className="space-y-2">
        <Label className="font-mono text-xs">REGISTRATION STATUS</Label>
        <Select 
          value={formData.registrationStatus} 
          onValueChange={(v) => setFormData({...formData, registrationStatus: v})}
        >
          <SelectTrigger className="font-mono">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ACTIVE" className="font-mono">ACTIVE</SelectItem>
            <SelectItem value="INACTIVE" className="font-mono">INACTIVE</SelectItem>
            <SelectItem value="MAINTENANCE" className="font-mono">MAINTENANCE</SelectItem>
            <SelectItem value="DECOMMISSIONED" className="font-mono">DECOMMISSIONED</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="pt-4 flex justify-end">
        <Button type="submit" className="font-mono w-full" disabled={registerDrone.isPending || updateDrone.isPending}>
          {initialData ? "UPDATE ASSET" : "INITIALIZE ASSET"}
        </Button>
      </div>
    </form>
  );
}
