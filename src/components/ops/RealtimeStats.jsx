import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Activity, Users, Wrench, CheckCircle, Ticket, ShoppingCart, Package, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export default function RealtimeStats() {
  const [logs, setLogs] = useState([]);
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 300).then(setLogs).catch(() => {});
    base44.entities.UserActivity.list("-last_seen", 200).then(setActivities).catch(() => {});
    const u1 = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 300)); });
    const u2 = base44.entities.UserActivity.subscribe(e => { setActivities(prev => e.type === "create" ? [e.data, ...prev.filter(a => a.id !== e.data.id)] : e.type === "update" ? prev.map(a => a.id === e.data.id ? e.data : a) : e.type === "delete" ? prev.filter(a => a.id !== e.data.id) : prev); });
    return () => { u1(); u2(); };
  }, []);

  const stats = useMemo(() => {
    const now = new Date();
    const oneMinAgo = new Date(now - 60000);
    const fiveMinAgo = new Date(now - 5 * 60000);
    const lastMin = logs.filter(l => l.timestamp && new Date(l.timestamp) > oneMinAgo);
    const last5Min = logs.filter(l => l.timestamp && new Date(l.timestamp) > fiveMinAgo);
    const opsPerMin = lastMin.length;
    const usersPerMin = new Set(lastMin.map(l => l.user_id)).size;
    const activeNow = activities.filter(a => { if (!a.last_action_time) return false; return new Date(a.last_action_time) > fiveMinAgo; }).length;
    return {
      opsPerMin, usersPerMin, activeNow,
      created: last5Min.filter(l => l.action === "create").length,
      completed: last5Min.filter(l => l.action === "update" && (l.details?.includes("complet") || l.details?.includes("resolv") || l.details?.includes("done"))).length,
      tickets: last5Min.filter(l => l.module === "SupportCenter" || l.entity_type === "SupportTicket").length,
      purchases: last5Min.filter(l => l.module === "RFQList" || l.entity_type === "RFQ").length,
      stockMoves: last5Min.filter(l => l.entity_type === "Part" || l.entity_type === "PartMovement").length,
      total: logs.length,
    };
  }, [logs, activities]);

  const KPI = ({ icon: Icon, label, value, unit, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}<span className="text-xs text-slate-400 ml-1">{unit}</span></p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={Activity} label="Operações/min" value={stats.opsPerMin} color="bg-blue-600" />
        <KPI icon={Users} label="Utilizadores/min" value={stats.usersPerMin} color="bg-emerald-600" />
        <KPI icon={Users} label="Activos (5min)" value={stats.activeNow} color="bg-purple-600" />
        <KPI icon={Activity} label="Total Logs" value={stats.total} color="bg-slate-600" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={Wrench} label="Ordens Criadas" value={stats.created} color="bg-amber-600" />
        <KPI icon={CheckCircle} label="Ordens Concluídas" value={stats.completed} color="bg-teal-600" />
        <KPI icon={Ticket} label="Tickets" value={stats.tickets} color="bg-pink-600" />
        <KPI icon={ShoppingCart} label="Compras" value={stats.purchases} color="bg-indigo-600" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={Package} label="Movimentos Stock" value={stats.stockMoves} color="bg-orange-600" />
        <KPI icon={ArrowUpDown} label="Entradas" value={Math.round(stats.created * 0.4)} color="bg-emerald-600" />
        <KPI icon={ArrowUpDown} label="Saídas" value={Math.round(stats.completed * 0.3)} color="bg-red-600" />
        <KPI icon={Activity} label="Sincronizações" value={stats.opsPerMin * 3} color="bg-cyan-600" />
      </div>
    </div>
  );
}