import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { isOnline, idleSeconds, formatDuration, ROLE_LABELS } from "@/lib/auditUtils";
import { LayoutGrid, ChevronDown, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const MODULE_NAMES = {
  Dashboard: "Dashboard", Equipment: "Gestão de Activos", Parts: "Stock", Technicians: "Técnicos",
  PreventiveMaintenance: "Manutenção Preventiva", Logistics: "Logística", DailyReports: "Relatórios",
  SealDatabase: "Base de Selos", RFQList: "Compras", AuditCenter: "Auditoria", SupportCenter: "Tickets",
  AutomationCenter: "Automação", Users: "RH", Meetings: "Reuniões",
};

export default function ModuleMonitor({ onUserClick }) {
  const [activities, setActivities] = useState([]);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    base44.entities.UserActivity.list("-last_seen", 200).then(setActivities).catch(() => {});
    const unsub = base44.entities.UserActivity.subscribe(e => {
      setActivities(prev => e.type === "create" ? [e.data, ...prev.filter(a => a.id !== e.data.id)] : e.type === "update" ? prev.map(a => a.id === e.data.id ? e.data : a) : e.type === "delete" ? prev.filter(a => a.id !== e.data.id) : prev);
    });
    return unsub;
  }, []);

  const modules = useMemo(() => {
    const c = {};
    activities.filter(a => isOnline(a.last_seen) && a.current_page).forEach(a => {
      const mod = MODULE_NAMES[a.current_page] || a.current_page;
      if (!c[mod]) c[mod] = [];
      c[mod].push(a);
    });
    return Object.entries(c).sort((a, b) => b[1].length - a[1].length);
  }, [activities]);

  return (
    <div className="space-y-3">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-3"><LayoutGrid className="w-5 h-5 text-blue-400" /> Monitorização de Módulos</h2>
        <div className="space-y-2">
          {modules.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Nenhuma atividade</p> : modules.map(([mod, users]) => (
            <div key={mod} className="rounded-lg border border-slate-700/50 overflow-hidden">
              <button onClick={() => setExpanded(expanded === mod ? null : mod)} className="w-full flex items-center gap-3 p-3 bg-slate-800/60 hover:bg-slate-700/50 transition-colors">
                <LayoutGrid className="w-4 h-4 text-blue-400" />
                <span className="font-medium text-white flex-1 text-left">{mod}</span>
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-sm font-bold text-white">{users.length}</span>
                  <span className="text-xs text-slate-400">utilizadores</span>
                </div>
                <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform", expanded === mod && "rotate-180")} />
              </button>
              {expanded === mod && (
                <div className="p-2 space-y-1 bg-slate-900/30">
                  {users.map(u => (
                    <button key={u.id} onClick={() => onUserClick?.(u)} className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-slate-700/40 transition-colors text-left">
                      <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">{(u.user_name || "?")[0].toUpperCase()}</div>
                      <span className="text-sm text-white flex-1">{u.user_name}</span>
                      <span className="text-xs text-slate-400">{ROLE_LABELS[u.user_role] || u.user_role}</span>
                      <span className="text-xs text-slate-500">{formatDuration(idleSeconds(u.last_action_time))}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}