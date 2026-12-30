import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { isOnline, idleSeconds, sessionSeconds, formatDuration, getUserStatus, ROLE_LABELS, DEVICE_ICONS } from "@/lib/auditUtils";
import { format } from "date-fns";
import { Users, Shield, UserCheck, MonitorSmartphone } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ActiveUsersMonitor({ onUserClick }) {
  const [activities, setActivities] = useState([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    base44.entities.UserActivity.list("-last_seen", 100).then(setActivities).catch(() => {});
    const unsub = base44.entities.UserActivity.subscribe((e) => {
      setActivities(prev => {
        if (e.type === "create") return [e.data, ...prev.filter(a => a.id !== e.data.id)];
        if (e.type === "update") return prev.map(a => a.id === e.data.id ? e.data : a);
        if (e.type === "delete") return prev.filter(a => a.id !== e.data.id);
        return prev;
      });
    });
    return unsub;
  }, []);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 2000);
    return () => clearInterval(i);
  }, []);

  const onlineUsers = useMemo(() => activities.filter(a => isOnline(a.last_seen)), [activities]);
  const stats = useMemo(() => ({
    total: onlineUsers.length,
    admins: onlineUsers.filter(a => a.user_role === "admin").length,
    tecnicos: onlineUsers.filter(a => a.user_role === "tecnico").length,
    sessions: activities.length,
  }), [onlineUsers, activities]);

  const STAT_CARD = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-4 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", color)}><Icon className="w-5 h-5 text-white" /></div>
      <div><p className="text-2xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <STAT_CARD icon={Users} label="Total Online" value={stats.total} color="bg-emerald-600" />
        <STAT_CARD icon={Shield} label="Administradores" value={stats.admins} color="bg-red-600" />
        <STAT_CARD icon={UserCheck} label="Técnicos" value={stats.tecnicos} color="bg-blue-600" />
        <STAT_CARD icon={MonitorSmartphone} label="Sessões Simultâneas" value={stats.sessions} color="bg-purple-600" />
      </div>

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left">
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Utilizador</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Perfil</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Estado</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">IP</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Dispositivo</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">SO</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Browser</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Cidade</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Login</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Sessão</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Página</th>
                <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Última Ação</th>
              </tr>
            </thead>
            <tbody>
              {onlineUsers.length === 0 ? (
                <tr><td colSpan={12} className="px-3 py-8 text-center text-slate-500">Nenhum utilizador online</td></tr>
              ) : onlineUsers.map(a => {
                const st = getUserStatus(a);
                return (
                  <tr key={a.id} onClick={() => onUserClick?.(a)} className="border-b border-slate-700/50 hover:bg-slate-700/30 cursor-pointer transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-shrink-0">
                          <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">{(a.user_name || "?")[0].toUpperCase()}</div>
                          <div className={cn("absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-800", st.dot)} />
                        </div>
                        <span className="font-medium text-white">{a.user_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{ROLE_LABELS[a.user_role] || a.user_role}</td>
                    <td className="px-3 py-2.5"><span className={cn("text-xs font-medium", st.color)}>{st.label}</span></td>
                    <td className="px-3 py-2.5 text-slate-400 font-mono text-xs">{a.ip_address || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-300">{DEVICE_ICONS[a.device] || ""} {a.device || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400">{a.os || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400">{a.browser || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-300">{a.city || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400 text-xs">{a.login_time ? format(new Date(a.login_time), "dd/MM HH:mm") : "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400 text-xs">{formatDuration(sessionSeconds(a.login_time))}</td>
                    <td className="px-3 py-2.5 text-slate-300">{a.current_page || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400 text-xs max-w-[160px] truncate">{a.last_action || "—"} ({formatDuration(idleSeconds(a.last_action_time))})</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}