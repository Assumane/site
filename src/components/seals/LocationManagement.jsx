import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, MapPin, Pencil, Trash2, Building2, Truck, Wrench, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const LOC_TYPES = [
  { key: "armazem", label: "Armazém", icon: Warehouse },
  { key: "cabine", label: "Cabine", icon: Building2 },
  { key: "viatura", label: "Viatura", icon: Truck },
  { key: "oficina", label: "Oficina", icon: Wrench },
  { key: "terminal", label: "Terminal", icon: MapPin },
  { key: "outro", label: "Outro", icon: MapPin },
];

export default function LocationManagement() {
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data: locations = [], isLoading } = useQuery({
    queryKey: ["sealLocations"],
    queryFn: () => base44.entities.SealLocation.list(),
  });
  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const createMutation = useMutation({
    mutationFn: (d) => base44.entities.SealLocation.create(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sealLocations"] }); setCreateOpen(false); toast.success("Localização criada!"); },
    onError: () => toast.error("Erro ao criar localização"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SealLocation.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sealLocations"] }); setEditTarget(null); toast.success("Localização actualizada!"); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.SealLocation.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sealLocations"] }); toast.success("Localização removida!"); },
  });

  const countAtLocation = (name) => equipment.filter(e => (e.current_location || e.location) === name).length;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Localizações de Selos</h2>
        <Button onClick={() => setCreateOpen(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-1.5" />Nova Localização
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
      ) : locations.length === 0 ? (
        <div className="bg-white/90 rounded-xl p-12 text-center">
          <MapPin className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">Nenhuma localização cadastrada</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {locations.map(loc => {
            const typeInfo = LOC_TYPES.find(t => t.key === loc.type) || LOC_TYPES.find(t => t.key === "outro");
            const Icon = typeInfo.icon;
            const count = countAtLocation(loc.name);
            return (
              <div key={loc.id} className={cn("bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100", !loc.active && "opacity-50")}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{loc.name}</p>
                      <Badge className="text-xs bg-slate-100 text-slate-600">{typeInfo.label}</Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setEditTarget(loc)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-blue-600">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => { if (confirm(`Remover "${loc.name}"?`)) deleteMutation.mutate(loc.id); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {loc.address && <p className="text-xs text-slate-400 mt-2">{loc.address}</p>}
                {loc.corridor && <p className="text-xs text-slate-400">Corredor: {loc.corridor}</p>}
                {loc.responsible_name && <p className="text-xs text-slate-400">Responsável: {loc.responsible_name}</p>}
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-2xl font-bold text-blue-700">{count}</span>
                  <span className="text-xs text-slate-500">selo(s) aqui</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(createOpen || editTarget) && (
        <LocationFormDialog
          location={editTarget}
          onClose={() => { setCreateOpen(false); setEditTarget(null); }}
          onSave={(data) => editTarget ? updateMutation.mutate({ id: editTarget.id, data }) : createMutation.mutate(data)}
          isSaving={createMutation.isPending || updateMutation.isPending}
        />
      )}
    </div>
  );
}

function LocationFormDialog({ location, onClose, onSave, isSaving }) {
  const [data, setData] = useState({
    name: location?.name || "",
    type: location?.type || "armazem",
    address: location?.address || "",
    corridor: location?.corridor || "",
    responsible_name: location?.responsible_name || "",
    active: location?.active ?? true,
    notes: location?.notes || "",
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600" />{location ? "Editar Localização" : "Nova Localização"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSave(data); }} className="space-y-3">
          <div>
            <Label>Nome</Label>
            <Input value={data.name} onChange={e => setData(d => ({ ...d, name: e.target.value }))} placeholder="Ex: Nacala Porto, CDN Ferrovia" required />
          </div>
          <div>
            <Label>Tipo</Label>
            <Select value={data.type} onValueChange={v => setData(d => ({ ...d, type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LOC_TYPES.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Endereço / Detalhe</Label>
            <Input value={data.address} onChange={e => setData(d => ({ ...d, address: e.target.value }))} placeholder="Opcional" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Corredor</Label>
              <Select value={data.corridor} onValueChange={v => setData(d => ({ ...d, corridor: v }))}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Norte">Norte</SelectItem>
                  <SelectItem value="Centro">Centro</SelectItem>
                  <SelectItem value="Sul">Sul</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Responsável</Label>
              <Input value={data.responsible_name} onChange={e => setData(d => ({ ...d, responsible_name: e.target.value }))} placeholder="Opcional" />
            </div>
          </div>
          <div>
            <Label>Observações</Label>
            <Input value={data.notes} onChange={e => setData(d => ({ ...d, notes: e.target.value }))} placeholder="Opcional" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={isSaving} className="bg-blue-600 hover:bg-blue-700">
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}