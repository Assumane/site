import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ArrowLeftRight, ScanLine, CheckCircle, Truck, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";

export default function TransferDialog() {
  const [open, setOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [fromLocation, setFromLocation] = useState("");
  const [toLocation, setToLocation] = useState("");
  const [selectedSeals, setSelectedSeals] = useState([]);
  const [reason, setReason] = useState("");
  const [receiveMode, setReceiveMode] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useUserPermissions();

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: locations = [] } = useQuery({
    queryKey: ["sealLocations"],
    queryFn: () => base44.entities.SealLocation.list(),
  });
  const { data: movements = [] } = useQuery({
    queryKey: ["sealMovements"],
    queryFn: () => base44.entities.SealMovement.list("-date"),
  });

  const updateSealMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Equipment.update(id, data),
  });
  const createMovementMutation = useMutation({
    mutationFn: (d) => base44.entities.SealMovement.create(d),
  });

  const sealsAtOrigin = fromLocation
    ? equipment.filter(e => (e.current_location || e.location) === fromLocation && ["disponivel", "em_transito"].includes(e.status))
    : [];

  const inTransitSeals = equipment.filter(e => e.status === "em_transito");

  const handleScan = (raw) => {
    setScanOpen(false);
    const seal = equipment.find(e => e.equipment_number === raw.trim() || e.qr_code === raw.trim());
    if (!seal) { toast.error("Selo não encontrado"); return; }
    if (selectedSeals.some(s => s.id === seal.id)) { toast.info("Selo já seleccionado"); return; }
    setSelectedSeals(prev => [...prev, seal]);
    toast.success(`Selo ${seal.equipment_number} adicionado`);
  };

  const handleTransfer = async () => {
    if (!toLocation) { toast.error("Seleccione o destino"); return; }
    if (selectedSeals.length === 0) { toast.error("Seleccione pelo menos um selo"); return; }
    if (fromLocation === toLocation) { toast.error("Origem e destino iguais"); return; }

    for (const seal of selectedSeals) {
      await updateSealMutation.mutateAsync({
        id: seal.id,
        data: { status: "em_transito", current_location: toLocation },
      });
      await createMovementMutation.mutateAsync({
        seal_id: seal.id,
        seal_number: seal.equipment_number,
        qr_code: seal.qr_code,
        movement_type: "transferencia",
        from_location: seal.current_location || seal.location,
        to_location: toLocation,
        previous_state: seal.status,
        new_state: "em_transito",
        responsible_id: user?.id,
        responsible_name: user?.full_name,
        user_id: user?.id,
        user_name: user?.full_name,
        date: new Date().toISOString(),
        reason: reason || `Transferência de ${fromLocation} para ${toLocation}`,
        corridor: seal.corridor,
      });
    }
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
    queryClient.invalidateQueries({ queryKey: ["sealMovements"] });
    toast.success(`${selectedSeals.length} selo(s) transferidos para ${toLocation} (em trânsito)`);
    setOpen(false);
    setSelectedSeals([]);
    setReason("");
  };

  const handleConfirmReceipt = async (seal) => {
    await updateSealMutation.mutateAsync({
      id: seal.id,
      data: { status: "disponivel", physical_status: "confirmado", last_physical_confirmation_date: new Date().toISOString(), confirmed_by: user?.full_name },
    });
    await createMovementMutation.mutateAsync({
      seal_id: seal.id,
      seal_number: seal.equipment_number,
      qr_code: seal.qr_code,
      movement_type: "confirmacao",
      from_location: seal.current_location,
      to_location: seal.current_location,
      previous_state: "em_transito",
      new_state: "disponivel",
      responsible_id: user?.id,
      responsible_name: user?.full_name,
      user_id: user?.id,
      user_name: user?.full_name,
      date: new Date().toISOString(),
      reason: "Confirmação de recebimento no destino",
      corridor: seal.corridor,
    });
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
    queryClient.invalidateQueries({ queryKey: ["sealMovements"] });
    toast.success(`Recebimento confirmado: ${seal.equipment_number}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Transferência de Selos</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setReceiveMode(!receiveMode)} className={cn("bg-white/90", receiveMode && "bg-purple-600 text-white hover:bg-purple-700")}>
            <PackageCheck className="w-4 h-4 mr-1.5" />{receiveMode ? "Modo Receção" : "Confirmar Receção"}
          </Button>
          <Button onClick={() => setOpen(true)} className="bg-blue-600 hover:bg-blue-700">
            <ArrowLeftRight className="w-4 h-4 mr-1.5" />Transferir Selos
          </Button>
        </div>
      </div>

      {receiveMode ? (
        <div className="bg-white/90 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2"><Truck className="w-4 h-4 text-amber-600" />Selos Em Trânsito — Confirmar Receção</h3>
          </div>
          {inTransitSeals.length === 0 ? (
            <p className="text-center py-8 text-slate-400">Nenhum selo em trânsito</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {inTransitSeals.map(seal => (
                <div key={seal.id} className="flex items-center gap-3 px-4 py-3">
                  <Truck className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <div className="flex-1">
                    <span className="font-mono font-bold text-slate-800 text-sm">{seal.equipment_number}</span>
                    <p className="text-xs text-slate-400">A caminho de: {seal.current_location || "—"}</p>
                  </div>
                  <Button size="sm" onClick={() => handleConfirmReceipt(seal)} className="bg-emerald-600 hover:bg-emerald-700">
                    <CheckCircle className="w-3.5 h-3.5 mr-1" />Confirmar Receção
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white/90 rounded-xl p-6 text-center">
          <Truck className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">Use "Transferir Selos" para mover selos entre localizações</p>
          <p className="text-xs text-slate-400 mt-1">Os selos ficam em trânsito até confirmação no destino</p>
        </div>
      )}

      {/* Transfer dialog */}
      <Dialog open={open} onOpenChange={() => setOpen(false)}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ArrowLeftRight className="w-5 h-5 text-blue-600" />Transferir Selos</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 flex-1 overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Origem</Label>
                <Select value={fromLocation} onValueChange={v => { setFromLocation(v); setSelectedSeals([]); }}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar origem" /></SelectTrigger>
                  <SelectContent>
                    {locations.map(l => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Destino</Label>
                <Select value={toLocation} onValueChange={setToLocation}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar destino" /></SelectTrigger>
                  <SelectContent>
                    {locations.map(l => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Motivo</Label>
              <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo da transferência" />
            </div>
            <div className="flex gap-2">
              <Button onClick={() => setScanOpen(true)} variant="outline" className="flex-1">
                <ScanLine className="w-4 h-4 mr-2" />Escanear para Adicionar
              </Button>
            </div>
            {fromLocation && (
              <div>
                <p className="text-xs text-slate-500 mb-1">Selos disponíveis na origem ({sealsAtOrigin.length}):</p>
                <div className="max-h-40 overflow-y-auto space-y-1 border border-slate-100 rounded-lg p-2">
                  {sealsAtOrigin.length === 0 ? <p className="text-center text-slate-400 text-xs py-4">Nenhum selo disponível</p> :
                    sealsAtOrigin.map(seal => (
                      <button
                        key={seal.id}
                        onClick={() => {
                          if (selectedSeals.some(s => s.id === seal.id)) {
                            setSelectedSeals(prev => prev.filter(s => s.id !== seal.id));
                          } else {
                            setSelectedSeals(prev => [...prev, seal]);
                          }
                        }}
                        className={cn("w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-left text-sm transition-colors",
                          selectedSeals.some(s => s.id === seal.id) ? "bg-blue-100 text-blue-700" : "hover:bg-slate-50")}
                      >
                        <span className="font-mono font-bold">{seal.equipment_number}</span>
                        <Badge className="text-xs bg-slate-100 text-slate-600">{seal.seal_type}</Badge>
                      </button>
                    ))}
                </div>
              </div>
            )}
            {selectedSeals.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 mb-1">Selos seleccionados ({selectedSeals.length}):</p>
                <div className="flex flex-wrap gap-1">
                  {selectedSeals.map(s => (
                    <Badge key={s.id} className="bg-blue-100 text-blue-700">{s.equipment_number}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleTransfer} disabled={updateSealMutation.isPending} className="bg-blue-600 hover:bg-blue-700">
              {updateSealMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <ArrowLeftRight className="w-4 h-4 mr-2" />Transferir {selectedSeals.length} Selo(s)
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <QRScannerDialog open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleScan} />
    </div>
  );
}