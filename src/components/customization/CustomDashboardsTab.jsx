import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, LayoutDashboard } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const WIDGET_OPTIONS = [
  { value: "kpi_entrada", label: "KPI: Entradas" },
  { value: "kpi_reparado", label: "KPI: Reparados" },
  { value: "kpi_backlog", label: "KPI: Backlog" },
  { value: "kpi_danificados", label: "KPI: Danificados" },
  { value: "chart_availability", label: "Gráfico: Disponibilidade" },
  { value: "chart_repair_rate", label: "Gráfico: Taxa de Reparação" },
  { value: "chart_mttr", label: "Gráfico: MTTR" },
  { value: "chart_backlog_corridor", label: "Gráfico: Backlog por Corredor" },
  { value: "table_equipment", label: "Tabela: Selos" },
  { value: "table_technicians", label: "Tabela: Técnicos" },
];

export default function CustomDashboardsTab() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["customizations", "custom_dashboard"],
    queryFn: () => base44.entities.Customization.filter({ type: "custom_dashboard" }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => id
      ? base44.entities.Customization.update(id, data)
      : base44.entities.Customization.create({ ...data, type: "custom_dashboard" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      queryClient.invalidateQueries({ queryKey: ["customizations", "custom_dashboard"] });
      setEditOpen(false);
      toast.success("Dashboard guardado!");
    },
    onError: () => toast.error("Erro ao guardar dashboard."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Customization.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      toast.success("Dashboard removido!");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Crie dashboards personalizados combinando widgets do sistema.</p>
        <Button onClick={() => { setEditing(null); setEditOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />Novo Dashboard
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white/5 rounded-xl border border-white/10">
          <LayoutDashboard className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-slate-400">Nenhum dashboard personalizado criado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map(c => {
            let config = {};
            try { config = JSON.parse(c.config || "{}"); } catch {}
            const widgets = config.widgets ? config.widgets.split(",") : [];
            return (
              <div key={c.id} className="bg-white/95 rounded-xl border border-white/10 p-5 shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                    <LayoutDashboard className="w-5 h-5 text-indigo-600" />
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
                {c.description && <p className="text-xs text-slate-500 mt-1 italic">{c.description}</p>}
                <div className="flex flex-wrap gap-1 mt-2">
                  {widgets.map((w, i) => (
                    <Badge key={i} className="bg-indigo-100 text-indigo-700 text-xs">{w.trim()}</Badge>
                  ))}
                </div>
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

      <DashboardEditDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        item={editing}
        onSave={(data) => saveMutation.mutate({ id: editing?.id, data })}
        isLoading={saveMutation.isPending}
      />
    </div>
  );
}

function DashboardEditDialog({ open, onClose, item, onSave, isLoading }) {
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [widgets, setWidgets] = useState([]);

  useEffect(() => {
    if (open) {
      let config = {};
      try { config = JSON.parse(item?.config || "{}"); } catch {}
      setLabel(item?.label || "");
      setKey(item?.key || "");
      setDescription(item?.description || "");
      setWidgets(config.widgets ? config.widgets.split(",").map(w => w.trim()) : []);
    }
  }, [open, item]);

  const toggleWidget = (val) => {
    setWidgets(prev => prev.includes(val) ? prev.filter(w => w !== val) : [...prev, val]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label || !key) { toast.error("Nome e chave são obrigatórios."); return; }
    const config = { widgets: widgets.join(",") };
    onSave({ key, label, description, module: "Dashboard", config: JSON.stringify(config), active: true });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-slate-50 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <LayoutDashboard className="w-5 h-5 text-blue-600" />
            {item ? "Editar Dashboard" : "Novo Dashboard Personalizado"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Nome do Dashboard *</label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="ex: Dashboard Operacional Norte" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Chave *</label>
            <Input value={key} onChange={e => setKey(e.target.value)} placeholder="ex: dashboard_operacional_norte" className="font-mono text-sm" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Descrição</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrição do dashboard..." rows={2} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Widgets a incluir</label>
            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1">
              {WIDGET_OPTIONS.map(w => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => toggleWidget(w.value)}
                  className={cn(
                    "text-left rounded-lg border-2 px-3 py-2 text-xs transition-all",
                    widgets.includes(w.value)
                      ? "border-blue-500 bg-blue-50 text-blue-700 font-semibold"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                  )}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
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