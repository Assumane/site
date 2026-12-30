import { useState, useMemo } from "react";
import {
  AlertTriangle, Clock, UserX, CalendarClock, Activity, Settings2,
  ChevronRight, Save
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getStaleTasks, getOverdueTasks, getUnassignedTasks, formatElapsed, DEFAULT_STALE_TASK_HOURS } from "@/lib/cabinTransfer";

export default function SupervisorMonitor({ workOrders, technicians, transfers = [], currentUser, onOpenOM }) {
  const [staleHours, setStaleHours] = useState(DEFAULT_STALE_TASK_HOURS);
  const [showSettings, setShowSettings] = useState(false);

  const stale = useMemo(() => getStaleTasks(workOrders, staleHours), [workOrders, staleHours]);
  const overdue = useMemo(() => getOverdueTasks(workOrders), [workOrders]);
  const unassigned = useMemo(() => getUnassignedTasks(workOrders), [workOrders]);
  const pendingTransfers = useMemo(() => transfers.filter(t => t.status === "pendente"), [transfers]);

  const activeOMs = workOrders.filter(o => o.status !== "concluida" && o.status !== "cancelada");

  const stats = [
    { label: "Tarefas Paradas", value: stale.length, icon: AlertTriangle, color: "text-red-600 bg-red-50", desc: `Sem actualização há +${staleHours}h` },
    { label: "Tarefas Atrasadas", value: overdue.length, icon: CalendarClock, color: "text-orange-600 bg-orange-50", desc: "Prazo ultrapassado" },
    { label: "Sem Responsável", value: unassigned.length, icon: UserX, color: "text-amber-600 bg-amber-50", desc: "Não atribuídas" },
    { label: "Transfer. Pendentes", value: pendingTransfers.length, icon: Clock, color: "text-indigo-600 bg-indigo-50", desc: "Aguardando aceitação" },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-blue-600" />Supervisão de Manutenções
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{activeOMs.length} manutenções activas</p>
        </div>
        <Button onClick={() => setShowSettings(!showSettings)} size="sm" variant="outline" className="h-8">
          <Settings2 className="w-3.5 h-3.5 mr-1" />Configurar
        </Button>
      </div>

      {/* Settings panel */}
      {showSettings && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-end gap-3">
          <div>
            <Label className="text-xs">Período de alerta (horas)</Label>
            <Input
              type="number"
              min="1"
              max="168"
              value={staleHours}
              onChange={e => setStaleHours(Math.max(1, +e.target.value || 1))}
              className="w-32 h-8"
            />
          </div>
          <p className="text-xs text-slate-500 flex-1 pb-2">
            Tarefas sem actualização há mais de {staleHours}h serão marcadas como paradas.
          </p>
          <Button size="sm" className="h-8" onClick={() => { setShowSettings(false); toast.success("Configuração guardada!"); }}>
            <Save className="w-3.5 h-3.5 mr-1" />Guardar
          </Button>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {stats.map(s => (
          <div key={s.label} className={cn("rounded-xl border p-3", s.color.replace("text-", "border-").replace("600", "100"))}>
            <div className="flex items-center gap-2 mb-1">
              <s.icon className="w-4 h-4" />
              <span className="text-xs font-medium text-slate-600">{s.label}</span>
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-[10px] text-slate-500 mt-0.5">{s.desc}</p>
          </div>
        ))}
      </div>

      {/* Stale tasks */}
      {stale.length > 0 && (
        <TaskSection
          title="Manutenções Sem Actualização"
          icon={AlertTriangle}
          color="text-red-600"
          items={stale}
          onOpenOM={onOpenOM}
          badge={(om) => `há ${formatElapsed(om.last_activity_date || om.opened_at)}`}
        />
      )}

      {/* Overdue tasks */}
      {overdue.length > 0 && (
        <TaskSection
          title="Manutenções Atrasadas"
          icon={CalendarClock}
          color="text-orange-600"
          items={overdue}
          onOpenOM={onOpenOM}
          badge={(om) => `Prazo: ${new Date(om.deadline).toLocaleDateString("pt")}`}
        />
      )}

      {/* Unassigned */}
      {unassigned.length > 0 && (
        <TaskSection
          title="Manutenções Sem Responsável"
          icon={UserX}
          color="text-amber-600"
          items={unassigned}
          onOpenOM={onOpenOM}
          badge={() => "Sem técnico"}
        />
      )}

      {/* Pending transfers */}
      {pendingTransfers.length > 0 && (
        <TaskSection
          title="Transferências Pendentes"
          icon={Clock}
          color="text-indigo-600"
          items={pendingTransfers.map(t => {
            const fullOM = workOrders.find(o => o.id === t.work_order_id);
            return fullOM || {
              id: t.work_order_id,
              order_number: t.order_number,
              cabin_name: t.cabin_name,
              responsible_name: t.to_technician_name,
              status: "transfer_pendente",
            };
          })}
          onOpenOM={onOpenOM}
          badge={(om) => `Para: ${om.responsible_name}`}
        />
      )}

      {stale.length === 0 && overdue.length === 0 && unassigned.length === 0 && pendingTransfers.length === 0 && (
        <div className="text-center py-8">
          <Activity className="w-10 h-10 text-emerald-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500">Todas as manutenções estão em dia.</p>
        </div>
      )}
    </div>
  );
}

function TaskSection({ title, icon: Icon, color, items, onOpenOM, badge }) {
  return (
    <div>
      <h4 className="text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1.5">
        <Icon className={`w-3.5 h-3.5 ${color}`} />{title} ({items.length})
      </h4>
      <div className="space-y-1.5">
        {items.map(om => (
          <button
            key={om.id}
            onClick={() => onOpenOM?.(om)}
            className="w-full text-left rounded-lg border border-slate-100 p-2.5 hover:shadow-sm transition-shadow bg-white flex items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-slate-800 truncate">{om.order_number}</p>
                <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100", color)}>{badge(om)}</span>
              </div>
              <p className="text-xs text-slate-500 truncate">{om.cabin_name} · Resp: {om.responsible_name || "—"}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}