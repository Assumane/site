import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, Type } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MODULES } from "@/lib/permissions";

// Chaves de labels conhecidas no sistema
const LABEL_SUGGESTIONS = [
  { key: "menu.Dashboard", label: "Dashboard" },
  { key: "menu.ExecutiveDashboard", label: "Dashboard Executivo" },
  { key: "menu.DailyReports", label: "Relatório Diário" },
  { key: "menu.Parts", label: "Peças" },
  { key: "menu.Equipment", label: "Gestão de Activos" },
  { key: "menu.Technicians", label: "Técnicos" },
  { key: "menu.PreventiveMaintenance", label: "Manutenção Preventiva" },
  { key: "menu.Logistics", label: "Logística" },
  { key: "menu.Supervisors", label: "Supervisores" },
  { key: "menu.SealDatabase", label: "Base de Dados de Selos" },
  { key: "menu.AlertSettings", label: "Configuração de Alertas" },
  { key: "menu.StockComponents", label: "Stock de Componentes" },
  { key: "menu.MonthlyReport", label: "Relatório Mensal" },
  { key: "menu.DataManagement", label: "Gestão de BD" },
  { key: "menu.Settings", label: "Definições" },
  { key: "menu.Users", label: "Utilizadores" },
  { key: "btn.new", label: "Novo" },
  { key: "btn.save", label: "Guardar" },
  { key: "btn.cancel", label: "Cancelar" },
  { key: "btn.edit", label: "Editar" },
  { key: "btn.delete", label: "Eliminar" },
  { key: "btn.export", label: "Exportar" },
  { key: "btn.search", label: "Pesquisar" },
  { key: "btn.filter", label: "Filtrar" },
];

export default function LabelOverridesTab() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["customizations", "label_override"],
    queryFn: () => base44.entities.Customization.filter({ type: "label_override" }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => id
      ? base44.entities.Customization.update(id, data)
      : base44.entities.Customization.create({ ...data, type: "label_override" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      queryClient.invalidateQueries({ queryKey: ["customizations", "label_override"] });
      setEditOpen(false);
      toast.success("Personalização guardada!");
    },
    onError: () => toast.error("Erro ao guardar personalização."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Customization.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      toast.success("Personalização removida!");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Renomeie menus, botões e textos do sistema.</p>
        <Button onClick={() => { setEditing(null); setEditOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />Nova Personalização
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white/5 rounded-xl border border-white/10">
          <Type className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-slate-400">Nenhuma personalização de texto criada.</p>
        </div>
      ) : (
        <div className="bg-white/95 rounded-xl border border-white/10 overflow-hidden">
          <table>
            <thead>
              <tr>
                <th className="text-left">Chave</th>
                <th className="text-left">Texto Original</th>
                <th className="text-left">Texto Personalizado</th>
                <th className="text-center">Estado</th>
                <th className="text-center">Acções</th>
              </tr>
            </thead>
            <tbody>
              {items.map(c => (
                <tr key={c.id}>
                  <td className="font-mono text-xs text-slate-600">{c.key}</td>
                  <td className="text-slate-500 text-sm">{c.original_label || "—"}</td>
                  <td className="font-semibold text-slate-800">{c.label}</td>
                  <td className="text-center">
                    <Badge className={cn("text-xs", c.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                      {c.active ? "Ativo" : "Inativo"}
                    </Badge>
                  </td>
                  <td className="text-center">
                    <div className="flex justify-center gap-1">
                      <button onClick={() => { setEditing(c); setEditOpen(true); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => { if (confirm("Eliminar?")) deleteMutation.mutate(c.id); }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <LabelEditDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        item={editing}
        onSave={(data) => saveMutation.mutate({ id: editing?.id, data })}
        isLoading={saveMutation.isPending}
      />
    </div>
  );
}

function LabelEditDialog({ open, onClose, item, onSave, isLoading }) {
  const [key, setKey] = useState(item?.key || "");
  const [label, setLabel] = useState(item?.label || "");
  const [originalLabel, setOriginalLabel] = useState(item?.original_label || "");
  const [module, setModule] = useState(item?.module || "global");
  const [active, setActive] = useState(item?.active ?? true);

  // Reset quando o dialog abre
  useEffect(() => {
    if (open) {
      setKey(item?.key || "");
      setLabel(item?.label || "");
      setOriginalLabel(item?.original_label || "");
      setModule(item?.module || "global");
      setActive(item?.active ?? true);
    }
  }, [open, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!key || !label) { toast.error("Chave e texto são obrigatórios."); return; }
    onSave({ key, label, original_label: originalLabel, module, active });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-slate-50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <Type className="w-5 h-5 text-blue-600" />
            {item ? "Editar Personalização" : "Nova Personalização de Texto"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Chave (identificador único)</label>
            <Select value={key} onValueChange={setKey}>
              <SelectTrigger><SelectValue placeholder="Seleccionar texto a personalizar..." /></SelectTrigger>
              <SelectContent className="max-h-72">
                {LABEL_SUGGESTIONS.map(s => (
                  <SelectItem key={s.key} value={s.key}>
                    <span className="font-mono text-xs">{s.key}</span> — {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-400 mt-1">Ou introduza uma chave personalizada:</p>
            <Input value={key} onChange={e => setKey(e.target.value)} placeholder="ex: menu.equipment" className="mt-1 font-mono text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Texto Original (referência)</label>
            <Input value={originalLabel} onChange={e => setOriginalLabel(e.target.value)} placeholder="Texto original..." className="text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Texto Personalizado *</label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="Novo texto..." className="text-sm" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Módulo</label>
            <Select value={module} onValueChange={setModule}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-60">
                <SelectItem value="global">Global (todos os módulos)</SelectItem>
                {MODULES.map(m => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="active-label" checked={active} onChange={e => setActive(e.target.checked)} className="rounded" />
            <label htmlFor="active-label" className="text-sm text-slate-600">Ativo</label>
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