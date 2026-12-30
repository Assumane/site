import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { isOnline, ROLE_LABELS } from "@/lib/auditUtils";
import { Users, MonitorSmartphone, LogIn, LogOut, Ban, UserX, UserPlus, Clock, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function GlobalStatsPanel() {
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

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const online = activities.filter(a => isOnline(a.last_seen));
    const inactive = activities.filter(a => !isOnline(a.last_seen));
    const loginsToday = logs.filter(l => l.action === "login" && l.timestamp && new Date(l.timestamp).toDateString() === today);
    const logoutsToday = logs.filter(l => l.action === "logout" && l.timestamp && new Date(l.timestamp).toDateString() === today);
    const uniqueIPs = new Set(logs.map(l => l.ip_address).filter(Boolean));
    return { online: online.length, active: activities.length, inactive: inactive.length, logins: loginsToday.length, logouts: logoutsToday.length, blocked: 0, suspended: 0, newUsers: 0, uniqueIPs: uniqueIPs.size };
  }, [activities, logs]);

  const KPI = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPI icon={Users} label="Online" value={stats.online} color="bg-emerald-600" />
        <KPI icon={MonitorSmartphone} label="Sessões Ativas" value={stats.active} color="bg-blue-600" />
        <KPI icon={Clock} label="Sessões Inativas" value={stats.inactive} color="bg-slate-600" />
        <KPI icon={LogIn} label="Logins Hoje" value={stats.logins} color="bg-purple-600" />
        <KPI icon={LogOut} label="Logouts Hoje" value={stats.logouts} color="bg-orange-600" />
        <KPI icon={Ban} label="Bloqueados" value={stats.blocked} color="bg-red-600" />
        <KPI icon={UserX} label="Suspensos" value={stats.suspended} color="bg-amber-600" />
        <KPI icon={UserPlus} label="Novos Utilizadores" value={stats.newUsers} color="bg-teal-600" />
        <KPI icon={Activity} label="IPs Únicos" value={stats.uniqueIPs} color="bg-indigo-600" />
        <KPI icon={Users} label="Total Registos" value={activities.length} color="bg-cyan-600" />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <h3 className="text-sm font-semibold text-white mb-2">Distribuição por Perfil</h3>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(ROLE_LABELS).map(([role, label]) => {
            const count = activities.filter(a => a.user_role === role && isOnline(a.last_seen)).length;
            return <div key={role} className="px-3 py-1.5 rounded-lg bg-slate-700/50 text-xs text-slate-300">{label}: <span className="font-bold text-white">{count}</span></div>;
          })}
        </div>
      </div>
    </div>
  );
}