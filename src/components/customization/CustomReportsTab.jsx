import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, FileBarChart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MODULES } from "@/lib/permissions";

const ENTITIES = [
  { value: "Equipment", label: "Gestão de Activos" },
  { value: "DailyReport", label: "Relatório Diário" },
  { value: "Technician", label: "Técnicos" },
  { value: "Part", label: "Peças" },
  { value: "Logistics", label: "Logística" },
  { value: "PartMovement", label: "Movimentações" },
];

const GROUP_OPTIONS = [
  { value: "", label: "Sem agrupamento" },
  { value: "corridor", label: "Corredor" },
  { value: "seal_type", label: "Tipo de Selo" },
  { value: "status", label: "Estado" },
  { value: "supplier", label: "Fabricante" },
];

export default function CustomReportsTab() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["customizations", "custom_report"],
    queryFn: () => base44.entities.Customization.filter({ type: "custom_report" }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => id
      ? base44.entities.Customization.update(id, data)
      : base44.entities.Customization.create({ ...data, type: "custom_report" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      queryClient.invalidateQueries({ queryKey: ["customizations", "custom_report"] });
      setEditOpen(false);
      toast.success("Relatório guardado!");
    },
    onError: () => toast.error("Erro ao guardar relatório."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Customization.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      toast.success("Relatório removido!");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Crie relatórios personalizados com campos, filtros e agrupamentos.</p>
        <Button onClick={() => { setEditing(null); setEditOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />Novo Relatório
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white/5 rounded-xl border border-white/10">
          <FileBarChart className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-slate-400">Nenhum relatório personalizado criado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map(c => {
            let config = {};
            try { config = JSON.parse(c.config || "{}"); } catch {}
            return (
              <div key={c.id} className="bg-white/95 rounded-xl border border-white/10 p-5 shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                    <FileBarChart className="w-5 h-5 text-purple-600" />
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
                <p className="text-xs text-slate-500 mt-1">Entidade: {config.entity}</p>
                {config.fields && <p className="text-xs text-slate-400 mt-0.5">Campos: {config.fields}</p>}
                {config.group_by && <p className="text-xs text-slate-400 mt-0.5">Agrupar por: {config.group_by}</p>}
                {c.description && <p className="text-xs text-slate-400 mt-1 italic">{c.description}</p>}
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

      <ReportEditDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        item={editing}
        onSave={(data) => saveMutation.mutate({ id: editing?.id, data })}
        isLoading={saveMutation.isPending}
      />
    </div>
  );
}

function ReportEditDialog({ open, onClose, item, onSave, isLoading }) {
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [module, setModule] = useState("Dashboard");
  const [entity, setEntity] = useState("Equipment");
  const [fields, setFields] = useState("");
  const [groupBy, setGroupBy] = useState("");
  const [filterField, setFilterField] = useState("");
  const [filterValue, setFilterValue] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (open) {
      let config = {};
      try { config = JSON.parse(item?.config || "{}"); } catch {}
      setLabel(item?.label || "");
      setKey(item?.key || "");
      setDescription(item?.description || "");
      setModule(item?.module || "Dashboard");
      setEntity(config.entity || "Equipment");
      setFields(config.fields || "");
      setGroupBy(config.group_by || "");
      setFilterField(config.filter_field || "");
      setFilterValue(config.filter_value || "");
      setActive(item?.active ?? true);
    }
  }, [open, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label || !key) { toast.error("Nome e chave são obrigatórios."); return; }
    const config = { entity, fields, group_by: groupBy, filter_field: filterField, filter_value: filterValue };
    onSave({ key, label, description, module, config: JSON.stringify(config), active });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-slate-50 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <FileBarChart className="w-5 h-5 text-blue-600" />
            {item ? "Editar Relatório" : "Novo Relatório Personalizado"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Nome do Relatório *</label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="ex: Relatório de Selos por Site" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Chave *</label>
            <Input value={key} onChange={e => setKey(e.target.value)} placeholder="ex: report_selos_site" className="font-mono text-sm" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Descrição</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrição do relatório..." rows={2} />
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
            <label className="text-xs font-medium text-slate-500 mb-1 block">Campos a incluir (separados por vírgula)</label>
            <Input value={fields} onChange={e => setFields(e.target.value)} placeholder="ex: equipment_number, corridor, status, created_date" className="font-mono text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Agrupar por</label>
            <Select value={groupBy || "_none"} onValueChange={v => setGroupBy(v === "_none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {GROUP_OPTIONS.map(g => <SelectItem key={g.value || "_none"} value={g.value || "_none"}>{g.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Filtro (opcional)</p>
            <div className="grid grid-cols-2 gap-2">
              <Input value={filterField} onChange={e => setFilterField(e.target.value)} placeholder="campo" className="font-mono text-xs" />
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