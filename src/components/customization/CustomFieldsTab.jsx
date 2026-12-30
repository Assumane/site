import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, PlusCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MODULES } from "@/lib/permissions";

const FIELD_TYPES = [
  { value: "text", label: "Texto" },
  { value: "number", label: "Número" },
  { value: "date", label: "Data" },
  { value: "select", label: "Lista de Opções" },
  { value: "textarea", label: "Texto Longo" },
  { value: "checkbox", label: "Sim/Não" },
];

export default function CustomFieldsTab() {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["customizations", "custom_field"],
    queryFn: () => base44.entities.Customization.filter({ type: "custom_field" }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => id
      ? base44.entities.Customization.update(id, data)
      : base44.entities.Customization.create({ ...data, type: "custom_field" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      queryClient.invalidateQueries({ queryKey: ["customizations", "custom_field"] });
      setEditOpen(false);
      toast.success("Campo personalizado guardado!");
    },
    onError: () => toast.error("Erro ao guardar campo."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Customization.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customizations"] });
      toast.success("Campo removido!");
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Crie campos personalizados em qualquer módulo.</p>
        <Button onClick={() => { setEditing(null); setEditOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" />Novo Campo
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white/5 rounded-xl border border-white/10">
          <PlusCircle className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-slate-400">Nenhum campo personalizado criado.</p>
        </div>
      ) : (
        <div className="bg-white/95 rounded-xl border border-white/10 overflow-hidden">
          <table>
            <thead>
              <tr>
                <th className="text-left">Campo</th>
                <th className="text-left">Chave</th>
                <th className="text-left">Módulo</th>
                <th className="text-left">Tipo</th>
                <th className="text-center">Estado</th>
                <th className="text-center">Acções</th>
              </tr>
            </thead>
            <tbody>
              {items.map(c => {
                let config = {};
                try { config = JSON.parse(c.config || "{}"); } catch {}
                return (
                  <tr key={c.id}>
                    <td className="font-semibold text-slate-800">{c.label}</td>
                    <td className="font-mono text-xs text-slate-500">{c.key}</td>
                    <td><Badge className="bg-slate-100 text-slate-600 text-xs">{c.module}</Badge></td>
                    <td className="text-slate-600 text-sm">{config.field_type || "text"}</td>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <FieldEditDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        item={editing}
        onSave={(data) => saveMutation.mutate({ id: editing?.id, data })}
        isLoading={saveMutation.isPending}
      />
    </div>
  );
}

function FieldEditDialog({ open, onClose, item, onSave, isLoading }) {
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [module, setModule] = useState("Equipment");
  const [fieldType, setFieldType] = useState("text");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (open) {
      let config = {};
      try { config = JSON.parse(item?.config || "{}"); } catch {}
      setLabel(item?.label || "");
      setKey(item?.key || "");
      setModule(item?.module || "Equipment");
      setFieldType(config.field_type || "text");
      setOptions(config.options || "");
      setRequired(config.required || false);
      setActive(item?.active ?? true);
    }
  }, [open, item]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label || !key) { toast.error("Nome e chave são obrigatórios."); return; }
    const config = { field_type: fieldType, required, options: fieldType === "select" ? options : "" };
    onSave({ key, label, module, config: JSON.stringify(config), active });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-slate-50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <PlusCircle className="w-5 h-5 text-blue-600" />
            {item ? "Editar Campo" : "Novo Campo Personalizado"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Nome do Campo *</label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="ex: Garantia Externa" required />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Chave (identificador) *</label>
            <Input value={key} onChange={e => setKey(e.target.value)} placeholder="ex: garantia_externa" className="font-mono text-sm" required />
          </div>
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
            <label className="text-xs font-medium text-slate-500 mb-1 block">Tipo de Campo</label>
            <Select value={fieldType} onValueChange={setFieldType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {fieldType === "select" && (
            <div>
              <label className="text-xs font-medium text-slate-500 mb-1 block">Opções (separadas por vírgula)</label>
              <Input value={options} onChange={e => setOptions(e.target.value)} placeholder="ex: Opção 1, Opção 2, Opção 3" />
            </div>
          )}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={required} onChange={e => setRequired(e.target.checked)} className="rounded" />
              Obrigatório
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="rounded" />
              Ativo
            </label>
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