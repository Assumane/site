import { Loader2, CheckCircle2, XCircle, Clock, RotateCcw, X, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const TYPE_LABELS = {
  email: "Email", report: "Relatório", notification: "Notificação", backup: "Backup",
  sync: "Sincronização", export: "Exportação", import: "Importação", cleanup: "Limpeza",
};

const PRIORITY_COLORS = {
  low: "text-slate-400", normal: "text-blue-400", high: "text-amber-400", critical: "text-red-400",
};

export default function TaskQueuePanel({ taskQueue }) {
  const { tasks, stats, processing, cancelTask, retryTask } = taskQueue;

  const statusIcon = { pending: Clock, processing: Loader2, completed: CheckCircle2, failed: XCircle, cancelled: X };
  const statusColor = {
    pending: "text-slate-400", processing: "text-blue-400", completed: "text-emerald-400", failed: "text-red-400", cancelled: "text-slate-500",
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 text-center">
          <p className="text-2xl font-bold text-slate-300">{stats.pending}</p>
          <p className="text-xs text-slate-400">Pendentes</p>
        </div>
        <div className="bg-blue-900/20 rounded-xl border border-blue-700/30 p-3 text-center">
          <p className="text-2xl font-bold text-blue-400">{stats.processing}</p>
          <p className="text-xs text-slate-400">A processar</p>
        </div>
        <div className="bg-emerald-900/20 rounded-xl border border-emerald-700/30 p-3 text-center">
          <p className="text-2xl font-bold text-emerald-400">{stats.completed}</p>
          <p className="text-xs text-slate-400">Concluídas</p>
        </div>
        <div className="bg-red-900/20 rounded-xl border border-red-700/30 p-3 text-center">
          <p className="text-2xl font-bold text-red-400">{stats.failed}</p>
          <p className="text-xs text-slate-400">Falhadas</p>
        </div>
      </div>

      {processing && (
        <div className="flex items-center gap-2 text-xs text-blue-400 px-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> A processar tarefa em segundo plano...
        </div>
      )}

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <div className="flex items-center gap-2 mb-2"><ListChecks className="w-4 h-4 text-blue-400" /><p className="text-sm font-semibold text-white">Fila de Tarefas Assíncrona</p></div>
        {tasks.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">Nenhuma tarefa na fila.</p>
        ) : (
          <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
            {tasks.slice(0, 30).map(t => {
              const Icon = statusIcon[t.status] || Clock;
              const color = statusColor[t.status] || "text-slate-400";
              return (
                <div key={t.id} className="flex items-center gap-2 p-2 rounded-lg bg-slate-700/30 border border-slate-700/50">
                  <Icon className={cn("w-4 h-4 flex-shrink-0", color, t.status === "processing" && "animate-spin")} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-white font-medium">{TYPE_LABELS[t.task_type] || t.task_type}</span>
                      <span className={cn("text-xs font-medium", PRIORITY_COLORS[t.priority] || "text-slate-400")}>{t.priority}</span>
                      {t.retry_count > 0 && <span className="text-xs text-amber-400">retry {t.retry_count}</span>}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {t.created_date ? format(new Date(t.created_date), "dd/MM HH:mm:ss") : "—"}
                      {t.duration_ms != null && t.status === "completed" && ` · ${t.duration_ms}ms`}
                      {t.error && ` · ${t.error}`}
                    </p>
                  </div>
                  {t.status === "pending" && <button onClick={() => cancelTask(t.id)} className="p-1 rounded text-slate-500 hover:text-red-400" title="Cancelar"><X className="w-3.5 h-3.5" /></button>}
                  {t.status === "failed" && <button onClick={() => retryTask(t.id)} className="p-1 rounded text-slate-500 hover:text-blue-400" title="Repetir"><RotateCcw className="w-3.5 h-3.5" /></button>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}