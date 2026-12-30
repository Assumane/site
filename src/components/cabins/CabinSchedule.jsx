import { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Plus, CalendarClock, AlertTriangle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const TYPE_CONFIG = {
  preventiva: { label: "Preventiva", color: "bg-blue-100 text-blue-700" },
  correctiva: { label: "Correctiva", color: "bg-red-100 text-red-700" },
  inspecao: { label: "Inspeção", color: "bg-purple-100 text-purple-700" },
  extraordinaria: { label: "Extraordinária", color: "bg-orange-100 text-orange-700" },
};

const STATUS_CONFIG = {
  agendada: { label: "Agendada", color: "bg-blue-100 text-blue-700" },
  em_execucao: { label: "Em Execução", color: "bg-orange-100 text-orange-700" },
  concluida: { label: "Concluída", color: "bg-emerald-100 text-emerald-700" },
  cancelada: { label: "Cancelada", color: "bg-slate-100 text-slate-600" },
  atrasada: { label: "Atrasada", color: "bg-red-100 text-red-700" },
};

export default function CabinSchedule({ cabins, components, maintenances, technicians, currentUser, onCreateOM }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list");
  const queryClient = useQueryClient();

  const createMut = useMutation({
    mutationFn: (data) => base44.entities.CabinMaintenance.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinMaintenances"] }); setOpen(false); toast.success("Manutenção agendada!"); },
  });

  const enriched = useMemo(() => maintenances.map(m => {
    const isOverdue = m.status === "agendada" && m.scheduled_date && new Date(m.scheduled_date) < new Date() && m.status !== "concluida";
    return { ...m, isOverdue };
  }), [maintenances]);

  const sorted = useMemo(() => [...enriched].sort((a, b) => {
    if (a.isOverdue && !b.isOverdue) return -1;
    if (!a.isOverdue && b.isOverdue) return 1;
    return new Date(a.scheduled_date || 0) - new Date(b.scheduled_date || 0);
  }), [enriched]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1">
          <button onClick={() => setView("list")} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium", view === "list" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600")}>Lista</button>
          <button onClick={() => setView("calendar")} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium", view === "calendar" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600")}>Calendário</button>
        </div>
        <Button onClick={() => setOpen(true)} size="sm"><Plus className="w-4 h-4 mr-1" />Agendar Manutenção</Button>
      </div>

      {view === "list" ? (
        <div className="space-y-2">
          {sorted.length === 0 ? (
            <div className="text-center py-12">
              <CalendarClock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">Nenhuma manutenção agendada</p>
            </div>
          ) : sorted.map(m => {
            const typeCfg = TYPE_CONFIG[m.type] || TYPE_CONFIG.preventiva;
            const statusCfg = STATUS_CONFIG[m.status] || (m.isOverdue ? STATUS_CONFIG.atrasada : STATUS_CONFIG.agendada);
            return (
              <div key={m.id} className={cn("rounded-xl border p-3 flex items-center gap-3", m.isOverdue ? "border-red-200 bg-red-50" : "border-slate-100")}>
                <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                  m.isOverdue ? "bg-red-100" : m.status === "concluida" ? "bg-emerald-100" : "bg-blue-100")}>
                  {m.isOverdue ? <AlertTriangle className="w-5 h-5 text-red-600" /> : m.status === "concluida" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Clock className="w-5 h-5 text-blue-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate">{m.cabin_name} — {m.description || "Manutenção"}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(m.scheduled_date).toLocaleDateString("pt")} {m.scheduled_time && `às ${m.scheduled_time}`}
                    {m.technician_name && ` · ${m.technician_name}`}
                    {m.periodicity && m.periodicity !== "none" && ` · ${m.periodicity}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", typeCfg.color)}>{typeCfg.label}</span>
                  <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", statusCfg.color)}>{statusCfg.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <CalendarView maintenances={sorted} />
      )}

      <ScheduleDialog open={open} onClose={() => setOpen(false)} cabins={components} components={components} technicians={technicians}
        onSubmit={createMut.mutate} isLoading={createMut.isPending} />
    </div>
  );
}

function CalendarView({ maintenances }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const days = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay();
    const days = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(year, month, d);
      const dayMaints = maintenances.filter(m => m.scheduled_date && new Date(m.scheduled_date).toDateString() === date.toDateString());
      days.push({ date, maints: dayMaints });
    }
    return days;
  }, [currentMonth, maintenances]);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-sm">←</button>
        <p className="font-bold text-slate-700">{currentMonth.toLocaleDateString("pt", { month: "long", year: "numeric" })}</p>
        <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-sm">→</button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-1">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(d => <p key={d} className="text-[10px] text-center text-slate-400 font-bold">{d}</p>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, i) => (
          <div key={i} className={cn("min-h-[60px] rounded-lg border p-1 text-[10px]",
            day ? "border-slate-100 bg-white" : "border-transparent",
            day?.date.toDateString() === new Date().toDateString() && "ring-2 ring-blue-400")}>
            {day && (
              <>
                <p className="text-slate-500 font-bold">{day.date.getDate()}</p>
                <div className="space-y-0.5 mt-0.5">
                  {day.maints.slice(0, 2).map(m => (
                    <div key={m.id} className={cn("rounded px-1 py-0.5 truncate",
                      m.isOverdue ? "bg-red-100 text-red-700" : m.status === "concluida" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700")}>
                      {m.cabin_name}
                    </div>
                  ))}
                  {day.maints.length > 2 && <p className="text-slate-400">+{day.maints.length - 2}</p>}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ScheduleDialog({ open, onClose, cabins, components, technicians, onSubmit, isLoading }) {
  const [form, setForm] = useState({});
  useEffect(() => { setForm({ type: "preventiva", priority: "media", periodicity: "none", status: "agendada" }); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Agendar Manutenção</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2">
            <Label>Cabine *</Label>
            <Select value={form.cabin_id || ""} onValueChange={v => setForm({ ...form, cabin_id: v, cabin_name: cabins.find(c => c.id === v)?.name, cabin_code: cabins.find(c => c.id === v)?.code })}>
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
            <Label>Tipo</Label>
            <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TYPE_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="col-span-2"><Label>Descrição</Label><Input value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Descrição da actividade" /></div>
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
            <Label>Técnico</Label>
            <Select value={form.technician_id || ""} onValueChange={v => setForm({ ...form, technician_id: v, technician_name: technicians.find(t => t.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Atribuir" /></SelectTrigger>
              <SelectContent>{technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Data *</Label><Input type="date" value={form.scheduled_date || ""} onChange={e => setForm({ ...form, scheduled_date: e.target.value })} /></div>
          <div><Label>Hora</Label><Input type="time" value={form.scheduled_time || ""} onChange={e => setForm({ ...form, scheduled_time: e.target.value })} /></div>
          <div><Label>Prazo</Label><Input type="date" value={form.deadline || ""} onChange={e => setForm({ ...form, deadline: e.target.value })} /></div>
          <div>
            <Label>Periodicidade</Label>
            <Select value={form.periodicity} onValueChange={v => setForm({ ...form, periodicity: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Única</SelectItem><SelectItem value="daily">Diária</SelectItem>
                <SelectItem value="weekly">Semanal</SelectItem><SelectItem value="monthly">Mensal</SelectItem>
                <SelectItem value="quarterly">Trimestral</SelectItem><SelectItem value="semiannual">Semestral</SelectItem>
                <SelectItem value="annual">Anual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2"><Label>Observações</Label><Textarea value={form.notes || ""} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.cabin_id || !form.scheduled_date || isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Agendar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}