import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { isOnline, idleSeconds, sessionSeconds, formatDuration, getUserStatus } from "@/lib/auditUtils";
import { MonitorSmartphone, MousePointerClick, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function PageMonitor({ onUserClick }) {
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    base44.entities.UserActivity.list("-last_seen", 200).then(setActivities).catch(() => {});
    base44.entities.AuditLog.list("-created_date", 200).then(setLogs).catch(() => {});
    const u1 = base44.entities.UserActivity.subscribe(e => {
      setActivities(prev => e.type === "create" ? [e.data, ...prev.filter(a => a.id !== e.data.id)] : e.type === "update" ? prev.map(a => a.id === e.data.id ? e.data : a) : e.type === "delete" ? prev.filter(a => a.id !== e.data.id) : prev);
    });
    const u2 = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 200)); });
    return () => { u1(); u2(); };
  }, []);

  const clickCounts = useMemo(() => {
    const c = {};
    logs.forEach(l => { if (l.user_id) c[l.user_id] = (c[l.user_id] || 0) + 1; });
    return c;
  }, [logs]);

  const onlineUsers = useMemo(() => activities.filter(a => isOnline(a.last_seen)), [activities]);

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 overflow-hidden">
      <div className="p-3 border-b border-slate-700/50 flex items-center gap-2">
        <MonitorSmartphone className="w-5 h-5 text-blue-400" />
        <h2 className="text-lg font-bold text-white">Monitorização de Páginas</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left">
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Utilizador</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Página Atual</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Tempo na Página</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Cliques</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Inatividade</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Última Ação</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Estado</th>
            </tr>
          </thead>
          <tbody>
            {onlineUsers.length === 0 ? <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-500">Nenhum utilizador online</td></tr> : onlineUsers.map(a => {
              const st = getUserStatus(a);
              const clicks = clickCounts[a.user_id] || 0;
              return (
                <tr key={a.id} onClick={() => onUserClick?.(a)} className="border-b border-slate-700/50 hover:bg-slate-700/30 cursor-pointer">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">{(a.user_name || "?")[0].toUpperCase()}</div>
                      <span className="font-medium text-white">{a.user_name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-slate-300">{a.current_page || "—"}</td>
                  <td className="px-3 py-2 text-slate-400 text-xs">{formatDuration(sessionSeconds(a.login_time))}</td>
                  <td className="px-3 py-2"><span className="inline-flex items-center gap-1 text-blue-300"><MousePointerClick className="w-3 h-3" />{clicks}</span></td>
                  <td className="px-3 py-2 text-slate-400 text-xs">{formatDuration(idleSeconds(a.last_action_time))}</td>
                  <td className="px-3 py-2 text-slate-400 text-xs max-w-[180px] truncate">{a.last_action || "—"}</td>
                  <td className="px-3 py-2"><span className={cn("text-xs font-medium", st.color)}>{st.label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}