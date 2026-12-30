import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { isOnline, idleSeconds, formatDuration, getUserStatus, ACTION_VERBS, ACTION_DOT_COLORS, ALERT_TYPE_LABELS, SEVERITY_CONFIG, ROLE_LABELS } from "@/lib/auditUtils";
import { Activity, Users, AlertTriangle, BarChart3, Radar, MonitorSmartphone } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function SOCLivePanel({ onUserClick }) {
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    base44.entities.UserActivity.list("-last_seen", 100).then(setActivities).catch(() => {});
    base44.entities.AuditLog.list("-created_date", 100).then(setLogs).catch(() => {});
    base44.entities.SecurityAlert.filter({ resolved: false }).then(setAlerts).catch(() => {});
  }, []);

  useEffect(() => {
    const u1 = base44.entities.UserActivity.subscribe((e) => {
      setActivities(prev => {
        if (e.type === "create") return [e.data, ...prev.filter(a => a.id !== e.data.id)];
        if (e.type === "update") return prev.map(a => a.id === e.data.id ? e.data : a);
        if (e.type === "delete") return prev.filter(a => a.id !== e.data.id);
        return prev;
      });
    });
    const u2 = base44.entities.AuditLog.subscribe((e) => {
      if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 100));
    });
    const u3 = base44.entities.SecurityAlert.subscribe((e) => {
      setAlerts(prev => {
        if (e.type === "create") return [e.data, ...prev];
        if (e.type === "update") return e.data.resolved ? prev.filter(a => a.id !== e.data.id) : prev.map(a => a.id === e.data.id ? e.data : a);
        if (e.type === "delete") return prev.filter(a => a.id !== e.data.id);
        return prev;
      });
    });
    return () => { u1(); u2(); u3(); };
  }, []);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 2000);
    return () => clearInterval(i);
  }, []);

  const onlineUsers = useMemo(() => activities.filter(a => isOnline(a.last_seen)), [activities]);
  const moduleUsage = useMemo(() => {
    const c = {};
    logs.forEach(l => { const m = l.module || l.page || "Outro"; c[m] = (c[m] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [logs]);
  const heatmap = useMemo(() => {
    const c = {};
    logs.forEach(l => { const p = l.page || "—"; c[p] = (c[p] || 0) + 1; });
    const max = Math.max(...Object.values(c), 1);
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([page, count]) => ({ page, count, intensity: count / max }));
  }, [logs]);
  const maxMod = Math.max(...moduleUsage.map(m => m[1]), 1);

  const KPI_CARD = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative"><Radar className="w-5 h-5 text-blue-400" /><div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full animate-pulse" /></div>
        <h2 className="text-lg font-bold text-white">Painel SOC Live</h2>
        <span className="text-xs text-emerald-400 flex items-center gap-1"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Tempo Real</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI_CARD icon={Users} label="Online" value={onlineUsers.length} color="bg-emerald-600" />
        <KPI_CARD icon={MonitorSmartphone} label="Sessões" value={activities.length} color="bg-blue-600" />
        <KPI_CARD icon={AlertTriangle} label="Alertas" value={alerts.length} color="bg-red-600" />
        <KPI_CARD icon={Activity} label="Ações (recentes)" value={logs.length} color="bg-purple-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Online Users */}
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2"><Users className="w-4 h-4 text-emerald-400" /> Utilizadores Online</h3>
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {onlineUsers.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Nenhum utilizador online</p> : onlineUsers.map(a => {
              const st = getUserStatus(a);
              return (
                <button key={a.id} onClick={() => onUserClick?.(a)} className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors text-left">
                  <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">{(a.user_name || "?")[0].toUpperCase()}</div>
                    <div className={cn("absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-800", st.dot)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5"><span className="text-sm font-medium text-white truncate">{a.user_name}</span><span className="text-[10px] text-slate-400">{ROLE_LABELS[a.user_role] || a.user_role}</span></div>
                    <p className="text-xs text-slate-400 truncate">📍 {a.current_page || "—"}</p>
                    <p className="text-xs text-slate-500 truncate">{a.last_action || "—"}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={cn("text-xs font-medium", st.color)}>{st.label}</p>
                    <p className="text-[10px] text-slate-500">{formatDuration(idleSeconds(a.last_action_time))}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          {/* Activity Feed */}
          <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2"><Activity className="w-4 h-4 text-blue-400" /> Atividade em Tempo Real</h3>
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {logs.slice(0, 15).map(l => (
                <div key={l.id} className="flex items-start gap-2 text-xs">
                  <div className={cn("w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0", ACTION_DOT_COLORS[l.action] || "bg-slate-500")} />
                  <span className="text-slate-500 font-mono flex-shrink-0">{l.timestamp ? format(new Date(l.timestamp), "HH:mm:ss") : "—"}</span>
                  <span className="text-slate-300"><span className="font-medium text-white">{l.user_name}</span> {ACTION_VERBS[l.action] || l.action} {l.record_name || l.entity_type || ""}</span>
                </div>
              ))}
              {logs.length === 0 && <p className="text-xs text-slate-500 text-center py-2">Sem atividade</p>}
            </div>
          </div>

          {/* Alerts */}
          {alerts.length > 0 && (
            <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
              <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-red-400" /> Alertas de Segurança</h3>
              <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
                {alerts.slice(0, 5).map(a => {
                  const sev = SEVERITY_CONFIG[a.severity] || SEVERITY_CONFIG.medium;
                  return (
                    <div key={a.id} className={cn("rounded-lg p-2 border text-xs", sev.bg, sev.border)}>
                      <div className="flex items-center justify-between">
                        <span className={cn("font-medium", sev.color)}>{sev.icon} {ALERT_TYPE_LABELS[a.alert_type] || a.alert_type}</span>
                        <span className="text-slate-500">{a.timestamp ? format(new Date(a.timestamp), "HH:mm") : ""}</span>
                      </div>
                      <p className="text-slate-300 mt-0.5">{a.details}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Module Usage */}
          <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-purple-400" /> Uso por Módulo</h3>
            <div className="space-y-1.5">
              {moduleUsage.map(([mod, count]) => (
                <div key={mod} className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 w-24 truncate flex-shrink-0">{mod}</span>
                  <div className="flex-1 h-4 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${(count / maxMod) * 100}%` }} />
                  </div>
                  <span className="text-xs text-white font-medium w-6 text-right">{count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Heatmap */}
          <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
            <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><MonitorSmartphone className="w-4 h-4 text-amber-400" /> Mapa de Calor — Páginas</h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {heatmap.map(({ page, count, intensity }) => (
                <div key={page} className="rounded-lg p-2 text-center" style={{ backgroundColor: `rgba(59,130,246,${0.08 + intensity * 0.7})` }}>
                  <p className="text-[10px] font-medium text-white truncate">{page}</p>
                  <p className="text-[10px] text-slate-300">{count}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}