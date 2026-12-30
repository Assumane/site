import { Activity, AlertTriangle, CheckCircle2, Zap, Clock, ShieldOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function HealthStatus({ health }) {
  const { status, responseTime, avgResponseTime, failures, circuitOpen, lastCheck, uptime, uptimeSeconds, history } = health;

  const statusConfig = {
    healthy: { label: "Saudável", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", icon: CheckCircle2 },
    degraded: { label: "Degradado", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", icon: AlertTriangle },
    down: { label: "Indisponível", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", icon: ShieldOff },
  };
  const cfg = circuitOpen ? { label: "Circuito Aberto", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", icon: ShieldOff } : (statusConfig[status] || statusConfig.healthy);
  const Icon = cfg.icon;

  const formatUptime = (s) => {
    if (s < 60) return `${s}s`;
    if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
    return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  };

  return (
    <div className="space-y-3">
      <div className={cn("rounded-xl border p-4 flex items-center gap-3", cfg.bg, cfg.border)}>
        <Icon className={cn("w-6 h-6", cfg.color)} />
        <div className="flex-1">
          <p className={cn("font-semibold", cfg.color)}>{cfg.label}</p>
          <p className="text-xs text-slate-400">
            {circuitOpen ? "Circuit breaker activo — a usar dados em cache. Recuperação automática em 60s." : `Última verificação: ${lastCheck ? format(new Date(lastCheck), "HH:mm:ss") : "—"}`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><Zap className="w-4 h-4 text-blue-400" /><span className="text-xs text-slate-400">Resposta</span></div>
          <p className="text-lg font-bold text-white">{responseTime}<span className="text-xs text-slate-500"> ms</span></p>
        </div>
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><Activity className="w-4 h-4 text-purple-400" /><span className="text-xs text-slate-400">Média</span></div>
          <p className="text-lg font-bold text-white">{avgResponseTime}<span className="text-xs text-slate-500"> ms</span></p>
        </div>
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><Clock className="w-4 h-4 text-emerald-400" /><span className="text-xs text-slate-400">Uptime</span></div>
          <p className="text-lg font-bold text-white">{uptime}<span className="text-xs text-slate-500">%</span></p>
        </div>
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><AlertTriangle className="w-4 h-4 text-red-400" /><span className="text-xs text-slate-400">Falhas</span></div>
          <p className="text-lg font-bold text-white">{failures}</p>
        </div>
      </div>

      {history.length > 0 && (
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <p className="text-xs text-slate-400 mb-2">Histórico de Resposta (últimas {history.length} verificações)</p>
          <div className="flex items-end gap-1 h-16">
            {history.map((h, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                <div
                  className={cn("w-full rounded-t transition-all", h.status === "healthy" ? "bg-emerald-500" : h.status === "degraded" ? "bg-amber-500" : "bg-red-500")}
                  style={{ height: h.status === "down" ? "100%" : `${Math.max(5, Math.min(100, (h.responseTime / Math.max(1, avgResponseTime * 2)) * 100))}%` }}
                  title={`${h.responseTime}ms · ${h.status}`}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <p className="text-xs text-slate-400 mb-2">Mecanismos de Recuperação Automática</p>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs"><span className="text-slate-300">Circuit Breaker</span><span className={cn("font-medium", circuitOpen ? "text-red-400" : "text-emerald-400")}>{circuitOpen ? "Activo (isolado)" : "Fechado (normal)"}</span></div>
          <div className="flex items-center justify-between text-xs"><span className="text-slate-300">Cache React Query</span><span className="text-emerald-400 font-medium">Activo (30s stale / 5min gc)</span></div>
          <div className="flex items-center justify-between text-xs"><span className="text-slate-300">Retry automático</span><span className="text-emerald-400 font-medium">3 tentativas por tarefa</span></div>
          <div className="flex items-center justify-between text-xs"><span className="text-slate-300">Tempo activo</span><span className="text-slate-300 font-medium">{formatUptime(uptimeSeconds)}</span></div>
        </div>
      </div>
    </div>
  );
}