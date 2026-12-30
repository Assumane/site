import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Plus, Truck, Star, Mail, Phone, Edit2, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { calculateSupplierScore, getSupplierScoreLabel, formatMZN } from "@/lib/partsIntelligence";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function PartsSuppliers({ suppliers, parts, costs }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const queryClient = useQueryClient();

  const createMut = useMutation({
    mutationFn: (data) => base44.entities.Supplier.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["suppliers"] }); setOpen(false); toast.success("Fornecedor criado!"); },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Supplier.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["suppliers"] }); setOpen(false); toast.success("Fornecedor actualizado!"); },
  });
  const deleteMut = useMutation({
    mutationFn: (id) => base44.entities.Supplier.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["suppliers"] }); toast.success("Fornecedor removido!"); },
  });

  const enriched = useMemo(() => suppliers.map(s => {
    const score = calculateSupplierScore(s);
    const { label, color } = getSupplierScoreLabel(score);
    const partsCount = parts.filter(p => p.supplier === s.name || p.preferred_supplier === s.name).length;
    const totalCost = costs.filter(c => c.supplier_name === s.name).reduce((a, c) => a + (c.total_real_cost || 0), 0);
    return { ...s, score, scoreLabel: label, scoreColor: color, partsCount, totalCost };
  }), [suppliers, parts, costs]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setEditing(null); setOpen(true); }} size="sm"><Plus className="w-4 h-4 mr-1" />Novo Fornecedor</Button>
      </div>

      {enriched.length === 0 ? (
        <div className="text-center py-12">
          <Truck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhum fornecedor registado</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {enriched.map(s => (
            <div key={s.id} className="rounded-xl border border-slate-100 p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-slate-800 truncate">{s.name}</p>
                  {s.legal_name && <p className="text-xs text-slate-400">{s.legal_name}</p>}
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm",
                    s.scoreColor === "green" ? "bg-emerald-500" : s.scoreColor === "blue" ? "bg-blue-500" : s.scoreColor === "yellow" ? "bg-yellow-500" : "bg-red-500")}>
                    {s.score}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-2">
                <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full",
                  s.scoreColor === "green" ? "bg-emerald-100 text-emerald-700" : s.scoreColor === "blue" ? "bg-blue-100 text-blue-700" : s.scoreColor === "yellow" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700")}>
                  {s.scoreLabel}
                </span>
                <span className={cn("text-[10px] px-2 py-0.5 rounded-full", s.status === "activo" ? "bg-green-50 text-green-600" : "bg-slate-100 text-slate-500")}>{s.status}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                <div><p className="text-slate-400">Compras</p><p className="font-bold text-slate-700">{s.total_orders || 0}</p></div>
                <div><p className="text-slate-400">Valor Total</p><p className="font-bold text-slate-700">{formatMZN(s.totalCost || s.total_value || 0)}</p></div>
                <div><p className="text-slate-400">Prazo Médio</p><p className="font-bold text-slate-700">{s.avg_delivery_days || 0} dias</p></div>
                <div><p className="text-slate-400">Peças</p><p className="font-bold text-slate-700">{s.partsCount}</p></div>
                <div><p className="text-slate-400">Pontualidade</p><p className="font-bold text-slate-700">{s.on_time_rate || 0}%</p></div>
                <div><p className="text-slate-400">Atrasos</p><p className="font-bold text-slate-700">{s.delay_rate || 0}%</p></div>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                {s.email && <a href={`mailto:${s.email}`} className="flex items-center gap-1 hover:text-blue-600"><Mail className="w-3 h-3" />{s.email}</a>}
                {s.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{s.phone}</span>}
              </div>

              <div className="flex gap-1 pt-2 border-t border-slate-100">
                <button onClick={() => { setEditing(s); setOpen(true); }} className="flex-1 text-xs py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center gap-1"><Edit2 className="w-3 h-3" />Editar</button>
                <button onClick={() => { if (confirm("Eliminar fornecedor?")) deleteMut.mutate(s.id); }} className="px-2 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600"><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <SupplierDialog open={open} onClose={() => setOpen(false)} editing={editing}
        onSubmit={data => editing ? updateMut.mutate({ id: editing.id, data }) : createMut.mutate(data)}
        isLoading={createMut.isPending || updateMut.isPending} />
    </div>
  );
}

function SupplierDialog({ open, onClose, editing, onSubmit, isLoading }) {
  const [form, setForm] = useState({});
  useEffect(() => { setForm(editing || { status: "activo" }); }, [editing, open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{editing ? "Editar Fornecedor" : "Novo Fornecedor"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div><Label>Nome *</Label><Input value={form.name || ""} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Razão Social</Label><Input value={form.legal_name || ""} onChange={e => setForm({ ...form, legal_name: e.target.value })} /></div>
          <div><Label>NIF/NUIT</Label><Input value={form.tax_id || ""} onChange={e => setForm({ ...form, tax_id: e.target.value })} /></div>
          <div><Label>Email</Label><Input value={form.email || ""} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
          <div><Label>Telefone</Label><Input value={form.phone || ""} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          <div><Label>Pessoa de Contacto</Label><Input value={form.contact_person || ""} onChange={e => setForm({ ...form, contact_person: e.target.value })} /></div>
          <div><Label>Categoria</Label><Input value={form.category || ""} onChange={e => setForm({ ...form, category: e.target.value })} /></div>
          <div><Label>Prazo Médio (dias)</Label><Input type="number" value={form.avg_delivery_days || 0} onChange={e => setForm({ ...form, avg_delivery_days: +e.target.value })} /></div>
          <div><Label>Pontualidade (%)</Label><Input type="number" value={form.on_time_rate || 0} onChange={e => setForm({ ...form, on_time_rate: +e.target.value })} /></div>
          <div><Label>Qualidade (0-100)</Label><Input type="number" value={form.quality_score || 0} onChange={e => setForm({ ...form, quality_score: +e.target.value })} /></div>
          <div className="col-span-2"><Label>Endereço</Label><Input value={form.address || ""} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          <div className="col-span-2"><Label>Observações</Label><Input value={form.notes || ""} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.name || isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}