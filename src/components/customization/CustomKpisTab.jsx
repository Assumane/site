import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, Gauge } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MODULES } from "@/lib/permissions";

const ENTITIES = [
  { value: "Equipment", label: "Gestão de Activos" },
  { value: "DailyReport", label: "Relatório Diário" },
  { value: "Technician", label: "Técnicos" },
  { value: "Part", label: "Peças" },
  { value: "Logistics", label: "Logística" },
];

const AGGREGATIONS = [
  { value: "count", label: "Contagem (total de registos)" },
  { value: "sum", label: "Soma (de um campo)" },
  { value: "avg", label: "Média (de um campo)" },
  { value: "min", label: "Mínimo" },
  { value: "max", label: "Máximo" },
];

export default function CustomKpisTab() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["customizations", "custom_kpi"],
    queryFn: () => base44.entities.Customization.filter({ type: "custom_kpi" }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => id
      ? base44.entities.Customization.update(id, data)
      : base44.entities.Customization.create({ ...data, type: "custom_kpi" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      queryClient.invalidateQueries({ queryKey: ["customizations", "custom_kpi"] });
      setEditOpen(false);
      toast.success("KPI guardado!");
    },
    onError: () => toast.error("Erro ao guardar KPI."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Customization.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      toast.success("KPI removido!");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Crie KPIs personalizados baseados em qualquer entidade.</p>
        <Button onClick={() => { setEditing(null); setEditOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />Novo KPI
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white/5 rounded-xl border border-white/10">
          <Gauge className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-slate-400">Nenhum KPI personalizado criado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map(c => {
            let config = {};
            try { config = JSON.parse(c.config || "{}"); } catch {}
            return (
              <div key={c.id} className="bg-white/95 rounded-xl border border-white/10 p-5 shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Gauge className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(c); setEditOpen(true); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => { if (confirm("Eliminar?")) deleteMutation.mutate(c.id); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-lg font-bold text-slate-800">{c.label}</p>
                <p className="text-xs text-slate-500 mt-1">{config.entity} · {config.aggregation}</p>
                {config.field && <p className="text-xs text-slate-400 mt-0.5">Campo: {config.field}</p>}
                {config.filter_field && <p className="text-xs text-slate-400 mt-0.5">Filtro: {config.filter_field} {config.filter_operator} {config.filter_value}</p>}
                <div className="mt-2">
                  <Badge className={cn("text-xs", c.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                    {c.active ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <KpiEditDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        item={editing}
        onSave={(data) => saveMutation.mutate({ id: editing?.id, data })}
        isLoading={saveMutation.isPending}
      />
    </div>
  );
}

function KpiEditDialog({ open, onClose, item, onSave, isLoading }) {
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [module, setModule] = useState("Dashboard");
  const [entity, setEntity] = useState("Equipment");
  const [aggregation, setAggregation] = useState("count");
  const [field, setField] = useState("");
  const [filterField, setFilterField] = useState("");
  const [filterOperator, setFilterOperator] = useState("eq");
  const [filterValue, setFilterValue] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (open) {
      let config = {};
      try { config = JSON.parse(item?.config || "{}"); } catch {}
      setLabel(item?.label || "");
      setKey(item?.key || "");
      setModule(item?.module || "Dashboard");
      setEntity(config.entity || "Equipment");
      setAggregation(config.aggregation || "count");
      setField(config.field || "");
      setFilterField(config.filter_field || "");
      setFilterOperator(config.filter_operator || "eq");
      setFilterValue(config.filter_value || "");
      setActive(item?.active ?? true);
    }
  }, [open, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label || !key) { toast.error("Nome e chave são obrigatórios."); return; }
    const config = { entity, aggregation, field, filter_field: filterField, filter_operator: filterOperator, filter_value: filterValue };
    onSave({ key, label, module, config: JSON.stringify(config), active });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-slate-50 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <Gauge className="w-5 h-5 text-blue-600" />
            {item ? "Editar KPI" : "Novo KPI Personalizado"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Nome do KPI *</label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="ex: Selos em Garantia" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Chave *</label>
            <Input value={key} onChange={e => setKey(e.target.value)} placeholder="ex: kpi_selos_garantia" className="font-mono text-sm" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Módulo</label>
              <Select value={module} onValueChange={setModule}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {MODULES.map(m => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Entidade</label>
              <Select value={entity} onValueChange={setEntity}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ENTITIES.map(e => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Agregação</label>
            <Select value={aggregation} onValueChange={setAggregation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {AGGREGATIONS.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {aggregation !== "count" && (
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Campo para agregar</label>
              <Input value={field} onChange={e => setField(e.target.value)} placeholder="ex: estimated_repair_time" className="font-mono text-sm" />
            </div>
          )}
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Filtro (opcional)</p>
            <div className="grid grid-cols-3 gap-2">
              <Input value={filterField} onChange={e => setFilterField(e.target.value)} placeholder="campo" className="font-mono text-xs" />
              <Select value={filterOperator} onValueChange={setFilterOperator}>
                <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="eq">= igual</SelectItem>
                  <SelectItem value="ne">≠ diferente</SelectItem>
                  <SelectItem value="gt">&gt; maior</SelectItem>
                  <SelectItem value="lt">&lt; menor</SelectItem>
                  <SelectItem value="contains">contém</SelectItem>
                </SelectContent>
              </Select>
              <Input value={filterValue} onChange={e => setFilterValue(e.target.value)} placeholder="valor" className="text-xs" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="rounded" />
            Ativo
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}