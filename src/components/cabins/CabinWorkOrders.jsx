import { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Search, Plus, ClipboardList, Loader2, Filter, ArrowLeftRight, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatElapsed, DEFAULT_STALE_TASK_HOURS } from "@/lib/cabinTransfer";

const STATUS_CONFIG = {
  aberta: { label: "Aberta", color: "bg-slate-100 text-slate-700" },
  atribuida: { label: "Atribuída", color: "bg-blue-100 text-blue-700" },
  em_diagnostico: { label: "Em Diagnóstico", color: "bg-purple-100 text-purple-700" },
  em_reparacao: { label: "Em Reparação", color: "bg-orange-100 text-orange-700" },
  aguardando_peca: { label: "Aguardando Peça", color: "bg-amber-100 text-amber-700" },
  pausada: { label: "Pausada", color: "bg-yellow-100 text-yellow-700" },
  em_validacao: { label: "Em Validação", color: "bg-cyan-100 text-cyan-700" },
  concluida: { label: "Concluída", color: "bg-emerald-100 text-emerald-700" },
  cancelada: { label: "Cancelada", color: "bg-red-100 text-red-700" },
};

const PRIORITY_CONFIG = {
  baixa: "bg-slate-100 text-slate-600",
  media: "bg-blue-100 text-blue-700",
  alta: "bg-orange-100 text-orange-700",
  critica: "bg-red-100 text-red-700",
};

export default function CabinWorkOrders({ cabins, components, workOrders, technicians, transfers = [], currentUser, onOpenOM, onCreateOM }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const pendingTransferIds = useMemo(() => new Set(transfers.filter(t => t.status === "pendente").map(t => t.work_order_id)), [transfers]);

  const filtered = useMemo(() => workOrders.filter(o => {
    const matchSearch = o.order_number?.toLowerCase().includes(search.toLowerCase()) || o.cabin_name?.toLowerCase().includes(search.toLowerCase()) || o.problem_description?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  }), [workOrders, search, statusFilter]);

  const isStale = (om) => {
    if (om.status === "concluida" || om.status === "cancelada") return false;
    const last = om.last_activity_date || om.opened_at;
    if (!last) return false;
    return (Date.now() - new Date(last).getTime()) > DEFAULT_STALE_TASK_HOURS * 60 * 60 * 1000;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input placeholder="Buscar por nº OM, cabine ou problema..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os estados</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={() => setOpen(true)} size="sm"><Plus className="w-4 h-4 mr-1" />Nova OM</Button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhuma ordem de manutenção encontrada</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(o => {
            const cfg = STATUS_CONFIG[o.status] || STATUS_CONFIG.aberta;
            return (
              <button key={o.id} onClick={() => onOpenOM(o)} className="w-full text-left rounded-xl border border-slate-100 p-3 hover:shadow-md transition-shadow bg-white">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-slate-800">{o.order_number}</p>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", cfg.color)}>{cfg.label}</span>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", PRIORITY_CONFIG[o.priority] || PRIORITY_CONFIG.media)}>{o.priority}</span>
                  </div>
                  <p className="text-xs text-slate-400">{new Date(o.opened_at).toLocaleDateString("pt")}</p>
                </div>
                <p className="text-sm text-slate-700 truncate">{o.cabin_name} {o.component_name && `· ${o.component_name}`}</p>
                {o.problem_description && <p className="text-xs text-slate-500 mt-0.5 truncate">{o.problem_description}</p>}
                <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400 flex-wrap">
                  {o.responsible_name && <span>Resp: {o.responsible_name}</span>}
                  {o.deadline && <span>Prazo: {new Date(o.deadline).toLocaleDateString("pt")}</span>}
                  {o.total_cost > 0 && <span>Custo: {o.total_cost.toLocaleString("pt-MZ")} MZN</span>}
                  {o.transfer_count > 0 && (
                    <span className="flex items-center gap-0.5 text-indigo-500"><ArrowLeftRight className="w-3 h-3" />{o.transfer_count}x</span>
                  )}
                </div>
                {pendingTransferIds.has(o.id) && (
                  <div className="mt-1.5 text-[10px] font-bold text-indigo-600 bg-indigo-50 rounded px-1.5 py-0.5 inline-block">
                    Transferência pendente → {o.pending_technician_name}
                  </div>
                )}
                {isStale(o) && (
                  <div className="mt-1 text-[10px] font-bold text-red-600 bg-red-50 rounded px-1.5 py-0.5 inline-flex items-center gap-0.5">
                    <AlertTriangle className="w-2.5 h-2.5" />Sem actualização há {formatElapsed(o.last_activity_date || o.opened_at)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <CreateOMDialog open={open} onClose={() => setOpen(false)} cabins={cabins} components={components} technicians={technicians}
        onSubmit={onCreateOM} />
    </div>
  );
}

function CreateOMDialog({ open, onClose, cabins, components, technicians, onSubmit }) {
  const [form, setForm] = useState({});
  useEffect(() => { setForm({ priority: "media", status: "aberta" }); }, [open]);

  const handleSubmit = () => {
    if (!form.cabin_id || !form.problem_description) {
      toast.error("Preencha cabine e problema identificado.");
      return;
    }
    const cabin = cabins.find(c => c.id === form.cabin_id);
    onSubmit({
      ...form,
      cabin_name: cabin?.name,
      cabin_code: cabin?.code,
      corridor: cabin?.corridor,
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nova Ordem de Manutenção</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2">
            <Label>Cabine *</Label>
            <Select value={form.cabin_id || ""} onValueChange={v => setForm({ ...form, cabin_id: v })}>
              <SelectTrigger><SelectValue placeholder="Seleccionar cabine" /></SelectTrigger>
              <SelectContent>{cabins.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Componente</Label>
            <Select value={form.component_id || ""} onValueChange={v => setForm({ ...form, component_id: v, component_name: components.find(c => c.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>
                {components.filter(c => c.cabin_id === form.cabin_id).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Prioridade</Label>
            <Select value={form.priority} onValueChange={v => setForm({ ...form, priority: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="baixa">Baixa</SelectItem><SelectItem value="media">Média</SelectItem>
                <SelectItem value="alta">Alta</SelectItem><SelectItem value="critica">Crítica</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Técnico Responsável</Label>
            <Select value={form.responsible_id || ""} onValueChange={v => setForm({ ...form, responsible_id: v, responsible_name: technicians.find(t => t.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Atribuir" /></SelectTrigger>
              <SelectContent>{technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Prazo</Label><Input type="date" value={form.deadline || ""} onChange={e => setForm({ ...form, deadline: e.target.value })} /></div>
          <div className="col-span-2"><Label>Problema Identificado *</Label><Textarea value={form.problem_description || ""} onChange={e => setForm({ ...form, problem_description: e.target.value })} rows={2} placeholder="Descreva o problema..." /></div>
          <div className="col-span-2"><Label>Descrição da Intervenção</Label><Textarea value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!form.cabin_id || !form.problem_description}>Criar OM</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}