import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Plus, Boxes, Edit2, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const TYPE_OPTIONS = [
  { value: "entrada_corrente", label: "Entrada de Corrente" },
  { value: "quadro_eletrico", label: "Quadro Eléctrico" },
  { value: "tomadas", label: "Tomadas" },
  { value: "iluminacao", label: "Iluminação" },
  { value: "ar_condicionado", label: "Ar Condicionado" },
  { value: "ups", label: "UPS" },
  { value: "rede_dados", label: "Rede de Dados" },
  { value: "switch", label: "Switch" },
  { value: "router", label: "Router" },
  { value: "computadores", label: "Computadores" },
  { value: "impressora", label: "Impressora" },
  { value: "cctv", label: "CCTV" },
  { value: "controlo_acesso", label: "Controlo de Acesso" },
  { value: "incendio", label: "Sistema de Incêndio" },
  { value: "portas_fechaduras", label: "Portas e Fechaduras" },
  { value: "mobiliario", label: "Mobiliário" },
  { value: "outro", label: "Outro" },
];

const STATUS_CONFIG = {
  operacional: { label: "Operacional", color: "bg-emerald-100 text-emerald-700" },
  com_falha: { label: "Com Falha", color: "bg-red-100 text-red-700" },
  em_reparacao: { label: "Em Reparação", color: "bg-orange-100 text-orange-700" },
  reparado: { label: "Reparado", color: "bg-blue-100 text-blue-700" },
  aguardando_peca: { label: "Aguardando Peça", color: "bg-amber-100 text-amber-700" },
  desativado: { label: "Desativado", color: "bg-slate-100 text-slate-600" },
};

export default function CabinComponents({ cabins, components, currentUser }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedCabin, setSelectedCabin] = useState("all");
  const queryClient = useQueryClient();
  const canManage = ["admin", "super_admin", "gestor"].includes(currentUser?.role);

  const createMut = useMutation({
    mutationFn: (data) => base44.entities.CabinComponent.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinComponents"] }); setOpen(false); toast.success("Componente adicionado!"); },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CabinComponent.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinComponents"] }); setOpen(false); toast.success("Componente actualizado!"); },
  });
  const deleteMut = useMutation({
    mutationFn: (id) => base44.entities.CabinComponent.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinComponents"] }); toast.success("Componente removido!"); },
  });

  const grouped = useMemo(() => {
    const filtered = selectedCabin === "all" ? components : components.filter(c => c.cabin_id === selectedCabin);
    const map = {};
    filtered.forEach(c => {
      const key = c.cabin_name || "Sem cabine";
      if (!map[key]) map[key] = { cabin: cabins.find(cb => cb.id === c.cabin_id), items: [] };
      map[key].items.push(c);
    });
    return Object.entries(map);
  }, [components, cabins, selectedCabin]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Select value={selectedCabin} onValueChange={setSelectedCabin}>
          <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Filtrar por cabine" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as cabines</SelectItem>
            {cabins.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {canManage && (
          <Button onClick={() => { setEditing(null); setOpen(true); }} size="sm"><Plus className="w-4 h-4 mr-1" />Novo Componente</Button>
        )}
      </div>

      {grouped.length === 0 ? (
        <div className="text-center py-12">
          <Boxes className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhum componente registado</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([cabinName, { cabin, items }]) => (
            <div key={cabinName} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center gap-2 mb-2">
                <p className="font-bold text-sm text-slate-800">{cabinName}</p>
                <span className="text-xs text-slate-400">({items.length} componentes)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {items.map(comp => {
                  const cfg = STATUS_CONFIG[comp.status] || STATUS_CONFIG.operacional;
                  return (
                    <div key={comp.id} className="rounded-lg border border-slate-100 p-2.5">
                      <div className="flex items-start justify-between mb-1">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-800 truncate">{comp.name}</p>
                          <p className="text-[10px] text-slate-400">{TYPE_OPTIONS.find(t => t.value === comp.type)?.label || comp.type}</p>
                        </div>
                        <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0", cfg.color)}>{cfg.label}</span>
                      </div>
                      {comp.brand && <p className="text-[10px] text-slate-500">{comp.brand} {comp.model}</p>}
                      {comp.failure_count > 0 && <p className="text-[10px] text-red-500 mt-1">{comp.failure_count} falhas registadas</p>}
                      {canManage && (
                        <div className="flex gap-1 mt-2 pt-2 border-t border-slate-50">
                          <button onClick={() => { setEditing(comp); setOpen(true); }} className="flex-1 text-[10px] py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center gap-1"><Edit2 className="w-2.5 h-2.5" />Editar</button>
                          <button onClick={() => { if (confirm("Eliminar componente?")) deleteMut.mutate(comp.id); }} className="px-1.5 py-1 rounded bg-red-100 hover:bg-red-200 text-red-600"><Trash2 className="w-2.5 h-2.5" /></button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <ComponentDialog open={open} onClose={() => setOpen(false)} editing={editing} cabins={cabins}
        onSubmit={data => editing ? updateMut.mutate({ id: editing.id, data }) : createMut.mutate(data)}
        isLoading={createMut.isPending || updateMut.isPending} />
    </div>
  );
}

function ComponentDialog({ open, onClose, editing, cabins, onSubmit, isLoading }) {
  const [form, setForm] = useState({});
  useMemo(() => { setForm(editing || { type: "outro", status: "operacional" }); }, [editing, open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{editing ? "Editar Componente" : "Novo Componente"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2">
            <Label>Cabine *</Label>
            <Select value={form.cabin_id || ""} onValueChange={v => setForm({ ...form, cabin_id: v, cabin_name: cabins.find(c => c.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Seleccionar cabine" /></SelectTrigger>
              <SelectContent>{cabins.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="col-span-2"><Label>Nome *</Label><Input value={form.name || ""} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ex: Quadro eléctrico principal" /></div>
          <div>
            <Label>Tipo</Label>
            <Select value={form.type || "outro"} onValueChange={v => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPE_OPTIONS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Estado</Label>
            <Select value={form.status || "operacional"} onValueChange={v => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Marca</Label><Input value={form.brand || ""} onChange={e => setForm({ ...form, brand: e.target.value })} /></div>
          <div><Label>Modelo</Label><Input value={form.model || ""} onChange={e => setForm({ ...form, model: e.target.value })} /></div>
          <div><Label>Nº de Série</Label><Input value={form.serial_number || ""} onChange={e => setForm({ ...form, serial_number: e.target.value })} /></div>
          <div><Label>Data Instalação</Label><Input type="date" value={form.install_date || ""} onChange={e => setForm({ ...form, install_date: e.target.value })} /></div>
          <div className="col-span-2"><Label>Descrição</Label><Textarea value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.name || !form.cabin_id || isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}