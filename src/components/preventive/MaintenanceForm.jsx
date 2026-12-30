import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDays } from "date-fns";
import { Loader2 } from "lucide-react";

const CYCLE_OPTIONS = [
  { value: "daily",      label: "Diário (1 dia)",          days: 1 },
  { value: "weekly",     label: "Semanal (7 dias)",         days: 7 },
  { value: "monthly",    label: "Mensal (30 dias)",         days: 30 },
  { value: "quarterly",  label: "Trimestral (90 dias)",     days: 90 },
  { value: "semiannual", label: "Semestral (180 dias)",     days: 180 },
  { value: "annual",     label: "Anual (365 dias)",         days: 365 },
  { value: "custom",     label: "Personalizado",            days: null },
];

const PRIORITY_OPTIONS = [
  { value: "low",      label: "Baixa" },
  { value: "medium",   label: "Média" },
  { value: "high",     label: "Alta" },
  { value: "critical", label: "Crítica" },
];

const DEFAULT_FORM = {
  equipment_id: "", title: "", description: "",
  cycle_type: "monthly", cycle_days: 30,
  last_done_date: "", next_due_date: "",
  priority: "medium", assigned_technician_id: "", notes: "", status: "active",
};

export default function MaintenanceForm({ open, onOpenChange, onSubmit, initialData, equipment, technicians, isLoading }) {
  const [form, setForm] = useState(DEFAULT_FORM);

  useEffect(() => {
    if (open) setForm(initialData ? { ...DEFAULT_FORM, ...initialData } : DEFAULT_FORM);
  }, [open, initialData]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleCycleChange = (val) => {
    const opt = CYCLE_OPTIONS.find(o => o.value === val);
    set("cycle_type", val);
    if (opt?.days) {
      set("cycle_days", opt.days);
      if (form.last_done_date) {
        set("next_due_date", addDays(new Date(form.last_done_date), opt.days).toISOString().split("T")[0]);
      }
    }
  };

  const handleLastDoneChange = (val) => {
    set("last_done_date", val);
    const days = form.cycle_days || 30;
    if (val) set("next_due_date", addDays(new Date(val), days).toISOString().split("T")[0]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initialData ? "Editar Plano de Manutenção" : "Novo Plano de Manutenção Preventiva"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Equipment */}
            <div className="sm:col-span-2 space-y-1">
              <Label>Equipamento *</Label>
              <Select value={form.equipment_id} onValueChange={v => set("equipment_id", v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar equipamento" /></SelectTrigger>
                <SelectContent>
                  {equipment.map(eq => (
                    <SelectItem key={eq.id} value={eq.id}>{eq.name} ({eq.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Title */}
            <div className="sm:col-span-2 space-y-1">
              <Label>Título da Tarefa *</Label>
              <Input value={form.title} onChange={e => set("title", e.target.value)} placeholder="Ex: Inspecção de cabos, Limpeza de filtros..." required />
            </div>

            {/* Cycle */}
            <div className="space-y-1">
              <Label>Ciclo de Inspecção *</Label>
              <Select value={form.cycle_type} onValueChange={handleCycleChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CYCLE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Custom days */}
            {form.cycle_type === "custom" && (
              <div className="space-y-1">
                <Label>Intervalo (dias) *</Label>
                <Input type="number" min={1} value={form.cycle_days} onChange={e => set("cycle_days", Number(e.target.value))} />
              </div>
            )}

            {/* Priority */}
            <div className="space-y-1">
              <Label>Prioridade</Label>
              <Select value={form.priority} onValueChange={v => set("priority", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Last done */}
            <div className="space-y-1">
              <Label>Última Execução</Label>
              <Input type="date" value={form.last_done_date} onChange={e => handleLastDoneChange(e.target.value)} />
            </div>

            {/* Next due */}
            <div className="space-y-1">
              <Label>Próxima Revisão *</Label>
              <Input type="date" value={form.next_due_date} onChange={e => set("next_due_date", e.target.value)} required />
            </div>

            {/* Technician */}
            <div className="sm:col-span-2 space-y-1">
              <Label>Técnico Responsável</Label>
              <Select value={form.assigned_technician_id || "none"} onValueChange={v => set("assigned_technician_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar técnico" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Description */}
            <div className="sm:col-span-2 space-y-1">
              <Label>Descrição</Label>
              <Textarea value={form.description} onChange={e => set("description", e.target.value)} placeholder="Descrever os passos de inspecção..." rows={3} />
            </div>

            {/* Notes */}
            <div className="sm:col-span-2 space-y-1">
              <Label>Observações</Label>
              <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
              {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {initialData ? "Guardar Alterações" : "Criar Plano"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}