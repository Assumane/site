import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { isOnline, ACTION_VERBS, ACTION_DOT_COLORS, ROLE_LABELS } from "@/lib/auditUtils";
import { Radar, Users, Activity, Server, Database, ShieldAlert, Globe, Zap, Cpu, AlertTriangle, CheckCircle2, Brain, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Link } from "react-router-dom";

export default function NOCSOCFullScreen() {
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const m = useOpsMetrics();

  useEffect(() => {
    base44.entities.UserActivity.list("-last_seen", 200).then(setActivities).catch(() => {});
    base44.entities.AuditLog.list("-created_date", 50).then(setLogs).catch(() => {});
    base44.entities.SecurityAlert.filter({ resolved: false }).then(setAlerts).catch(() => {});
    const u1 = base44.entities.UserActivity.subscribe(e => setActivities(prev => e.type === "create" ? [e.data, ...prev.filter(a => a.id !== e.data.id)] : e.type === "update" ? prev.map(a => a.id === e.data.id ? e.data : a) : e.type === "delete" ? prev.filter(a => a.id !== e.data.id) : prev));
    const u2 = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 50)); });
    return () => { u1(); u2(); };
  }, []);

  const onlineUsers = activities.filter(a => isOnline(a.last_seen));
  const onlineServices = m.services.filter(s => s.status === "online").length;
  const criticalAlerts = alerts.filter(a => a.severity === "critical" || a.severity === "high").length;

  return (
    <div className="fixed inset-0 bg-slate-950 text-white overflow-hidden flex flex-col p-4">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative"><Radar className="w-8 h-8 text-blue-400" /><div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full animate-pulse" /></div>
          <div><h1 className="text-2xl font-bold">NOC / SOC — Centro de Operações</h1><p className="text-sm text-slate-400">SIGMA-MECTS, SA · Monitorização em Tempo Real</p></div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-emerald-400 flex items-center gap-1"><span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" /> Tempo Real · {format(new Date(), "dd/MM/yyyy HH:mm:ss")}</span>
          <Link to="/AuditCenter" className="text-sm text-slate-400 hover:text-white flex items-center gap-1"><Maximize2 className="w-4 h-4" /> Sair</Link>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3 flex-1 min-h-0">
        {/* Left column */}
        <div className="col-span-3 space-y-3 flex flex-col">
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><Users className="w-4 h-4 text-emerald-400" /> Utilizadores Online</h3>
            <p className="text-4xl font-bold text-white">{onlineUsers.length}</p>
            <div className="space-y-1 mt-2 max-h-32 overflow-y-auto">
              {onlineUsers.slice(0, 8).map(a => <div key={a.id} className="text-xs text-slate-300 flex items-center gap-1"><div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" /> {a.user_name} · {a.current_page || "—"}</div>)}
            </div>
          </div>
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3 flex-1">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><Server className="w-4 h-4 text-blue-400" /> Saúde do Sistema</h3>
            <div className="space-y-2">
              {[{ label: "CPU", value: m.server.cpu, icon: Cpu, color: "bg-blue-500" }, { label: "RAM", value: m.server.ram, icon: Cpu, color: "bg-purple-500" }, { label: "Disco", value: m.server.disk, icon: Cpu, color: "bg-amber-500" }, { label: "Cache", value: m.database.cache, icon: Cpu, color: "bg-teal-500" }].map(r => (
                <div key={r.label}><div className="flex justify-between text-xs mb-0.5"><span className="text-slate-400">{r.label}</span><span className="text-white">{Math.round(r.value)}%</span></div><div className="h-2 bg-slate-700 rounded-full overflow-hidden"><div className={cn("h-full rounded-full transition-all duration-700", r.color)} style={{ width: `${r.value}%` }} /></div></div>
              ))}
            </div>
          </div>
        </div>

        {/* Center column */}
        <div className="col-span-6 space-y-3 flex flex-col">
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Online", value: onlineUsers.length, icon: Users, color: "text-emerald-400", bg: "bg-emerald-500/10" },
              { label: "Serviços OK", value: `${onlineServices}/${m.services.length}`, icon: CheckCircle2, color: "text-blue-400", bg: "bg-blue-500/10" },
              { label: "Alertas Críticos", value: criticalAlerts, icon: AlertTriangle, color: "text-red-400", bg: "bg-red-500/10" },
              { label: "Consultas/s", value: m.database.queriesPerSec, icon: Database, color: "text-purple-400", bg: "bg-purple-500/10" },
            ].map(k => (
              <div key={k.label} className={cn("rounded-xl border border-slate-700/50 p-3 text-center", k.bg)}>
                <k.icon className={cn("w-6 h-6 mx-auto mb-1", k.color)} />
                <p className="text-2xl font-bold text-white">{k.value}</p>
                <p className="text-xs text-slate-400">{k.label}</p>
              </div>
            ))}
          </div>
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3 flex-1 min-h-0 flex flex-col">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><Activity className="w-4 h-4 text-blue-400" /> Eventos em Tempo Real</h3>
            <div className="space-y-1 overflow-y-auto flex-1">
              {logs.slice(0, 25).map((l, i) => (
                <div key={l.id || i} className="flex items-center gap-2 text-xs py-1">
                  <span className="text-slate-500 font-mono">{l.timestamp ? format(new Date(l.timestamp), "HH:mm:ss") : "—"}</span>
                  <div className={cn("w-1.5 h-1.5 rounded-full", ACTION_DOT_COLORS[l.action] || "bg-slate-500")} />
                  <span className="text-white font-medium">{l.user_name}</span>
                  <span className="text-slate-300">{ACTION_VERBS[l.action] || l.action}</span>
                  <span className="text-blue-300">{l.record_name || l.entity_type || l.page || ""}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="col-span-3 space-y-3 flex flex-col">
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><ShieldAlert className="w-4 h-4 text-red-400" /> Alertas</h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {alerts.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">Sem alertas</p> : alerts.slice(0, 5).map(a => (
                <div key={a.id} className={cn("rounded p-2 text-xs", a.severity === "critical" ? "bg-red-900/40" : "bg-amber-900/40")}>
                  <span className="text-white font-medium">{a.alert_type}</span>
                  <p className="text-slate-400">{a.user_name} · {a.timestamp ? format(new Date(a.timestamp), "HH:mm") : ""}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3 flex-1">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><Globe className="w-4 h-4 text-blue-400" /> Serviços</h3>
            <div className="space-y-1">
              {m.services.map(s => (
                <div key={s.name} className="flex items-center gap-2 text-xs">
                  <span className={cn("w-2 h-2 rounded-full", s.status === "online" ? "bg-emerald-500" : s.status === "degraded" ? "bg-amber-500 animate-pulse" : "bg-red-500 animate-pulse")} />
                  <span className="text-slate-300 flex-1">{s.name}</span>
                  <span className="text-slate-500">{s.latency}ms</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-1"><Brain className="w-4 h-4 text-purple-400" /> IA</h3>
            <p className="text-xs text-slate-300">Sistema processou {logs.length} operações recentes. {criticalAlerts > 0 ? `${criticalAlerts} alertas críticos activos.` : "Sem anomalias detectadas."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}