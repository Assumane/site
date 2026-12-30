import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Brain, AlertTriangle, TrendingUp, Sparkles, ShieldAlert, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function AIPanel() {
  const [logs, setLogs] = useState([]);
  const [activities, setActivities] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 500).then(setLogs).catch(() => {});
    base44.entities.UserActivity.list("-last_seen", 200).then(setActivities).catch(() => {});
    base44.entities.SecurityAlert.filter({ resolved: false }).then(setAlerts).catch(() => {});
    const u1 = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 500)); });
    const u2 = base44.entities.SecurityAlert.subscribe(e => { if (e.type === "create") setAlerts(prev => [e.data, ...prev]); });
    return () => { u1(); u2(); };
  }, []);

  const analysis = useMemo(() => {
    const now = new Date();
    const oneHourAgo = new Date(now - 60 * 60000);
    const recentLogs = logs.filter(l => l.timestamp && new Date(l.timestamp) > oneHourAgo);
    const olderLogs = logs.filter(l => l.timestamp && new Date(l.timestamp) > new Date(now - 2 * 3600000) && new Date(l.timestamp) <= oneHourAgo);
    const moduleCounts = {};
    const oldModuleCounts = {};
    recentLogs.forEach(l => { const m = l.module || l.page || "Outro"; moduleCounts[m] = (moduleCounts[m] || 0) + 1; });
    olderLogs.forEach(l => { const m = l.module || l.page || "Outro"; oldModuleCounts[m] = (oldModuleCounts[m] || 0) + 1; });
    const insights = [];
    Object.keys(moduleCounts).forEach(mod => {
      const recent = moduleCounts[mod], old = oldModuleCounts[mod] || 1;
      const change = Math.round(((recent - old) / old) * 100);
      if (Math.abs(change) > 20) insights.push({ icon: TrendingUp, color: change > 0 ? "text-amber-400" : "text-emerald-400", text: `O módulo ${mod} registou ${change > 0 ? "aumento" : "diminuição"} de ${Math.abs(change)}% na utilização na última hora.` });
    });
    const exportCounts = {};
    recentLogs.forEach(l => { if (l.action === "export") exportCounts[l.user_name] = (exportCounts[l.user_name] || 0) + 1; });
    const avgExports = Object.values(exportCounts).length > 0 ? Object.values(exportCounts).reduce((a, b) => a + b, 0) / Object.values(exportCounts).length : 0;
    Object.entries(exportCounts).forEach(([user, count]) => { if (count > avgExports * 2 && count > 3) insights.push({ icon: AlertTriangle, color: "text-red-400", text: `O utilizador ${user} realizou um número invulgarmente elevado de exportações (${count} na última hora).` }); });
    const offHours = recentLogs.filter(l => { const h = l.timestamp ? new Date(l.timestamp).getHours() : 12; return h < 7 || h > 22; });
    if (offHours.length > 5) insights.push({ icon: ShieldAlert, color: "text-amber-400", text: `Detectado acesso fora do horário normal (${offHours.length} eventos entre 22h e 7h).` });
    const deleteCounts = {};
    recentLogs.forEach(l => { if (l.action === "delete") deleteCounts[l.user_name] = (deleteCounts[l.user_name] || 0) + 1; });
    Object.entries(deleteCounts).forEach(([user, count]) => { if (count > 10) insights.push({ icon: AlertTriangle, color: "text-red-400", text: `O utilizador ${user} eliminou ${count} registos na última hora — possível actividade anómala.` }); });
    insights.push({ icon: Activity, color: "text-blue-400", text: `Sistema processou ${recentLogs.length} operações na última hora, ${logs.length} no total.` });
    if (alerts.length > 0) insights.push({ icon: ShieldAlert, color: "text-red-400", text: `${alerts.length} alertas de segurança activos requerem atenção.` });
    const riskUsers = activities.map(a => {
      const userLogs = recentLogs.filter(l => l.user_name === a.user_name);
      const exports_ = userLogs.filter(l => l.action === "export").length;
      const deletes = userLogs.filter(l => l.action === "delete").length;
      const score = Math.min(100, userLogs.length * 2 + exports_ * 10 + deletes * 8);
      return { name: a.user_name, role: a.user_role, score, actions: userLogs.length, exports: exports_, deletes: deletes };
    }).filter(u => u.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
    return { insights, riskUsers, highRisk: riskUsers.filter(u => u.score > 50).length, medRisk: riskUsers.filter(u => u.score > 20 && u.score <= 50).length, lowRisk: riskUsers.filter(u => u.score <= 20).length };
  }, [logs, activities, alerts]);

  const KPI = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <KPI icon={AlertTriangle} label="Risco Alto" value={analysis.highRisk} color="bg-red-600" />
        <KPI icon={ShieldAlert} label="Risco Médio" value={analysis.medRisk} color="bg-amber-600" />
        <KPI icon={Brain} label="Risco Baixo" value={analysis.lowRisk} color="bg-emerald-600" />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3"><Sparkles className="w-4 h-4 text-purple-400" /> Insights Gerados Automaticamente</h3>
        <div className="space-y-2">
          {analysis.insights.map((ins, i) => (
            <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-700/30">
              <ins.icon className={cn("w-4 h-4 flex-shrink-0 mt-0.5", ins.color)} />
              <p className="text-sm text-slate-300">{ins.text}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 max-h-[300px] overflow-y-auto">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><Brain className="w-4 h-4 text-purple-400" /> Análise de Risco por Utilizador</h3>
        {analysis.riskUsers.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Sem dados suficientes</p> : analysis.riskUsers.map((u, i) => (
          <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-700/30 last:border-0">
            <div className={cn("w-2 h-2 rounded-full", u.score > 50 ? "bg-red-500" : u.score > 20 ? "bg-amber-500" : "bg-emerald-500")} />
            <span className="text-sm text-white flex-1">{u.name}</span>
            <span className="text-xs text-slate-400">{u.actions} acções · {u.exports} exp · {u.deletes} del</span>
            <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden"><div className={cn("h-full rounded-full", u.score > 50 ? "bg-red-500" : u.score > 20 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${u.score}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}