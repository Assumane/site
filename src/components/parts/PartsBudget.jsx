import { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Plus, Wallet, Edit2, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { formatMZN } from "@/lib/partsIntelligence";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function PartsBudget({ budgets, costs }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const queryClient = useQueryClient();

  const createMut = useMutation({
    mutationFn: (data) => base44.entities.Budget.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); setOpen(false); toast.success("Orçamento criado!"); },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Budget.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); setOpen(false); toast.success("Orçamento actualizado!"); },
  });
  const deleteMut = useMutation({
    mutationFn: (id) => base44.entities.Budget.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["budgets"] }); toast.success("Orçamento removido!"); },
  });

  const enriched = useMemo(() => budgets.map(b => {
    const used = costs.filter(c => {
      if (!c.date) return false;
      const d = new Date(c.date);
      const start = b.period_start ? new Date(b.period_start) : null;
      const end = b.period_end ? new Date(b.period_end) : null;
      if (start && d < start) return false;
      if (end && d > end) return false;
      if (b.scope_type === "site" && b.scope_value && c.site !== b.scope_value) return false;
      if (b.scope_type === "categoria" && b.scope_value && c.category !== b.scope_value) return false;
      return true;
    }).reduce((a, c) => a + (c.total_real_cost || 0), 0);
    const remaining = (b.amount_planned || 0) - used;
    const pct = b.amount_planned > 0 ? (used / b.amount_planned) * 100 : 0;
    let status = "normal";
    if (pct >= 100) status = "excedido";
    else if (pct >= 90) status = "critico";
    else if (pct >= 80) status = "atencao";
    return { ...b, used, remaining, pct, status };
  }), [budgets, costs]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setEditing(null); setOpen(true); }} size="sm"><Plus className="w-4 h-4 mr-1" />Novo Orçamento</Button>
      </div>

      {enriched.length === 0 ? (
        <div className="text-center py-12">
          <Wallet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhum orçamento definido</p>
        </div>
      ) : (
        <div className="space-y-3">
          {enriched.map(b => {
            const barColor = b.status === "excedido" ? "bg-red-500" : b.status === "critico" ? "bg-orange-500" : b.status === "atencao" ? "bg-yellow-500" : "bg-emerald-500";
            return (
              <div key={b.id} className="rounded-xl border border-slate-100 p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-bold text-sm text-slate-800">{b.title}</p>
                    <p className="text-xs text-slate-400">{b.scope_type} · {b.scope_value || "—"} · {b.period_type}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(b); setOpen(true); }} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"><Edit2 className="w-3 h-3" /></button>
                    <button onClick={() => { if (confirm("Eliminar orçamento?")) deleteMut.mutate(b.id); }} className="p-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs mb-2">
                  <div><p className="text-slate-400">Orçado</p><p className="font-bold text-slate-700">{formatMZN(b.amount_planned)}</p></div>
                  <div><p className="text-slate-400">Utilizado</p><p className="font-bold text-slate-700">{formatMZN(b.used)}</p></div>
                  <div><p className="text-slate-400">Saldo</p><p className={cn("font-bold", b.remaining < 0 ? "text-red-600" : "text-emerald-600")}>{formatMZN(b.remaining)}</p></div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${Math.min(100, b.pct)}%` }} />
                  </div>
                  <span className={cn("text-xs font-bold w-12 text-right",
                    b.status === "excedido" ? "text-red-600" : b.status === "critico" ? "text-orange-600" : b.status === "atencao" ? "text-yellow-600" : "text-emerald-600")}>
                    {b.pct.toFixed(0)}%
                  </span>
                </div>
                {b.status === "excedido" && <p className="text-xs text-red-600 mt-1 font-medium">⚠️ Orçamento excedido!</p>}
                {b.status === "critico" && <p className="text-xs text-orange-600 mt-1 font-medium">⚠️ Aproximando do limite</p>}
              </div>
            );
          })}
        </div>
      )}

      <BudgetDialog open={open} onClose={() => setOpen(false)} editing={editing}
        onSubmit={data => editing ? updateMut.mutate({ id: editing.id, data }) : createMut.mutate(data)}
        isLoading={createMut.isPending || updateMut.isPending} />
    </div>
  );
}

function BudgetDialog({ open, onClose, editing, onSubmit, isLoading }) {
  const [form, setForm] = useState({});
  useEffect(() => { setForm(editing || { scope_type: "site", period_type: "mensal", status: "activo" }); }, [editing, open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{editing ? "Editar Orçamento" : "Novo Orçamento"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2"><Label>Título *</Label><Input value={form.title || ""} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div>
            <Label>Âmbito</Label>
            <Select value={form.scope_type} onValueChange={v => setForm({ ...form, scope_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="site">Site</SelectItem>
                <SelectItem value="departamento">Departamento</SelectItem>
                <SelectItem value="categoria">Categoria</SelectItem>
                <SelectItem value="equipamento">Equipamento</SelectItem>
                <SelectItem value="projecto">Projecto</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Valor do Âmbito</Label><Input value={form.scope_value || ""} onChange={e => setForm({ ...form, scope_value: e.target.value })} /></div>
          <div>
            <Label>Período</Label>
            <Select value={form.period_type} onValueChange={v => setForm({ ...form, period_type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mensal">Mensal</SelectItem>
                <SelectItem value="trimestral">Trimestral</SelectItem>
                <SelectItem value="anual">Anual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Valor Orçado (MZN) *</Label><Input type="number" value={form.amount_planned || 0} onChange={e => setForm({ ...form, amount_planned: +e.target.value })} /></div>
          <div><Label>Início</Label><Input type="date" value={form.period_start || ""} onChange={e => setForm({ ...form, period_start: e.target.value })} /></div>
          <div><Label>Fim</Label><Input type="date" value={form.period_end || ""} onChange={e => setForm({ ...form, period_end: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.title || !form.amount_planned || isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}