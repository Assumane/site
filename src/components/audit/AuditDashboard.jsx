import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ACTION_LABELS, isOnline } from "@/lib/auditUtils";
import { Users, LogIn, LogOut, Activity, FilePlus, FileEdit, FileMinus, Download, Upload, AlertTriangle, ShieldX, MonitorSmartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid } from "recharts";
import { format } from "date-fns";

const PIE_COLORS = ["#3b82f6", "#ef4444", "#f59e0b", "#10b981", "#8b5cf6", "#06b6d4", "#ec4899", "#6366f1", "#14b8a6", "#f97316"];

export default function AuditDashboard() {
  const [logs, setLogs] = useState([]);
  const [activities, setActivities] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 200).then(setLogs).catch(() => {});
    base44.entities.UserActivity.list("-last_seen", 100).then(setActivities).catch(() => {});
    base44.entities.SecurityAlert.list("-created_date", 100).then(setAlerts).catch(() => {});
  }, []);

  const todayStr = new Date().toISOString().substring(0, 10);
  const todayLogs = useMemo(() => logs.filter(l => l.timestamp?.startsWith(todayStr)), [logs, todayStr]);
  const onlineUsers = useMemo(() => activities.filter(a => isOnline(a.last_seen)), [activities]);

  const kpis = useMemo(() => ({
    online: onlineUsers.length,
    sessions: activities.length,
    logins: todayLogs.filter(l => l.action === "login").length,
    logouts: todayLogs.filter(l => l.action === "logout").length,
    operations: todayLogs.filter(l => !["login","logout","page_view"].includes(l.action)).length,
    created: todayLogs.filter(l => l.action === "create").length,
    updated: todayLogs.filter(l => l.action === "update").length,
    deleted: todayLogs.filter(l => l.action === "delete").length,
    exports: todayLogs.filter(l => l.action === "export").length,
    imports: todayLogs.filter(l => l.action === "upload").length,
    alerts: alerts.filter(a => !a.resolved).length,
    failedLogins: 0,
  }), [todayLogs, onlineUsers, activities, alerts]);

  const actionsByType = useMemo(() => {
    const c = {};
    logs.forEach(l => { if (l.action !== "page_view") c[l.action] = (c[l.action] || 0) + 1; });
    return Object.entries(c).map(([action, count]) => ({ name: ACTION_LABELS[action] || action, value: count })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [logs]);

  const topUsers = useMemo(() => {
    const c = {};
    logs.forEach(l => { if (l.action !== "page_view" && l.action !== "login" && l.action !== "logout") c[l.user_name] = (c[l.user_name] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name: name?.split(" ")[0] || "?", count }));
  }, [logs]);

  const hourly = useMemo(() => {
    const c = {};
    for (let h = 0; h < 24; h++) c[h] = 0;
    todayLogs.forEach(l => { if (l.timestamp) c[new Date(l.timestamp).getHours()]++; });
    return Object.entries(c).map(([h, count]) => ({ hour: `${h}h`, count }));
  }, [todayLogs]);

  const KPI = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div className="min-w-0"><p className="text-xl font-bold text-white truncate">{value}</p><p className="text-xs text-slate-400 truncate">{label}</p></div>
    </div>
  );

  const chartTooltipStyle = { backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: "8px", fontSize: "12px", color: "#e2e8f0" };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
        <KPI icon={Users} label="Online" value={kpis.online} color="bg-emerald-600" />
        <KPI icon={MonitorSmartphone} label="Sessões Ativas" value={kpis.sessions} color="bg-blue-600" />
        <KPI icon={LogIn} label="Logins Hoje" value={kpis.logins} color="bg-teal-600" />
        <KPI icon={LogOut} label="Logouts Hoje" value={kpis.logouts} color="bg-slate-600" />
        <KPI icon={Activity} label="Operações Hoje" value={kpis.operations} color="bg-purple-600" />
        <KPI icon={AlertTriangle} label="Alertas" value={kpis.alerts} color="bg-red-600" />
        <KPI icon={FilePlus} label="Criados" value={kpis.created} color="bg-blue-600" />
        <KPI icon={FileEdit} label="Alterados" value={kpis.updated} color="bg-amber-600" />
        <KPI icon={FileMinus} label="Eliminados" value={kpis.deleted} color="bg-red-600" />
        <KPI icon={Download} label="Exportações" value={kpis.exports} color="bg-indigo-600" />
        <KPI icon={Upload} label="Importações" value={kpis.imports} color="bg-cyan-600" />
        <KPI icon={ShieldX} label="Logins Falhados" value={kpis.failedLogins} color="bg-orange-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Actions by type */}
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Ações por Tipo</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={actionsByType} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`} labelLine={false} fontSize={10} fill="#3b82f6">
                {actionsByType.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={chartTooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Top users */}
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Top 5 Utilizadores Mais Ativos</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={topUsers} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis type="number" stroke="#64748b" fontSize={11} />
              <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={11} width={70} />
              <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "#33415533" }} />
              <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Hourly activity */}
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold text-white mb-3">Atividade por Hora (Hoje)</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={hourly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="hour" stroke="#64748b" fontSize={10} interval={2} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: "#3b82f6" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}