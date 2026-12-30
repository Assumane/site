import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ALERT_TYPE_LABELS, SEVERITY_CONFIG } from "@/lib/auditUtils";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

export default function SecurityAlertsPanel({ user }) {
  const [alerts, setAlerts] = useState([]);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [showResolved, setShowResolved] = useState(false);

  useEffect(() => {
    base44.entities.SecurityAlert.list("-created_date", 200).then(setAlerts).catch(() => {});
    const unsub = base44.entities.SecurityAlert.subscribe((e) => {
      setAlerts(prev => {
        if (e.type === "create") return [e.data, ...prev];
        if (e.type === "update") return prev.map(a => a.id === e.data.id ? e.data : a);
        if (e.type === "delete") return prev.filter(a => a.id !== e.data.id);
        return prev;
      });
    });
    return unsub;
  }, []);

  const filtered = useMemo(() => alerts.filter(a => {
    if (!showResolved && a.resolved) return false;
    if (severityFilter !== "all" && a.severity !== severityFilter) return false;
    return true;
  }), [alerts, showResolved, severityFilter]);

  const handleResolve = async (id) => {
    try {
      await base44.entities.SecurityAlert.update(id, {
        resolved: true,
        resolved_by: user?.full_name || user?.email || "—",
        resolved_at: new Date().toISOString(),
      });
    } catch {}
  };

  const stats = useMemo(() => ({
    total: alerts.length,
    unresolved: alerts.filter(a => !a.resolved).length,
    critical: alerts.filter(a => !a.resolved && a.severity === "critical").length,
    high: alerts.filter(a => !a.resolved && a.severity === "high").length,
  }), [alerts]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 text-center"><p className="text-2xl font-bold text-white">{stats.total}</p><p className="text-xs text-slate-400">Total Alertas</p></div>
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 text-center"><p className="text-2xl font-bold text-amber-400">{stats.unresolved}</p><p className="text-xs text-slate-400">Por Resolver</p></div>
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 text-center"><p className="text-2xl font-bold text-red-400">{stats.critical + stats.high}</p><p className="text-xs text-slate-400">Alta/Crítica</p></div>
      </div>

      <div className="flex items-center gap-2">
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-40 bg-slate-800 border-slate-700 text-white h-8 text-sm"><Filter className="w-3 h-3 mr-1" /><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todas as severidades</SelectItem><SelectItem value="critical">Crítica</SelectItem><SelectItem value="high">Alta</SelectItem><SelectItem value="medium">Média</SelectItem><SelectItem value="low">Baixa</SelectItem></SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={() => setShowResolved(!showResolved)} className="border-slate-700 text-slate-300 h-8 text-xs">{showResolved ? "Ocultar Resolvidos" : "Mostrar Resolvidos"}</Button>
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-8 bg-slate-800/40 rounded-xl border border-slate-700/50">
            <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm text-slate-400">Nenhum alerta para mostrar</p>
          </div>
        ) : filtered.map(a => {
          const sev = SEVERITY_CONFIG[a.severity] || SEVERITY_CONFIG.medium;
          return (
            <div key={a.id} className={cn("rounded-xl border p-3", sev.bg, sev.border)}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className={cn("w-4 h-4", sev.color)} />
                    <span className={cn("text-sm font-semibold", sev.color)}>{ALERT_TYPE_LABELS[a.alert_type] || a.alert_type}</span>
                    <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-medium", sev.bg, sev.color, "border", sev.border)}>{sev.label}</span>
                    {a.resolved && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Resolvido</span>}
                  </div>
                  <p className="text-sm text-slate-300">{a.details}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                    <span>👤 {a.user_name}</span>
                    {a.ip_address && <span>IP: {a.ip_address}</span>}
                    {a.city && <span>📍 {a.city}</span>}
                    <span>🕐 {a.timestamp ? format(new Date(a.timestamp), "dd/MM HH:mm") : "—"}</span>
                    {a.resolved && a.resolved_by && <span>✅ {a.resolved_by}</span>}
                  </div>
                </div>
                {!a.resolved && (
                  <Button size="sm" variant="outline" onClick={() => handleResolve(a.id)} className={cn("border h-7 text-xs flex-shrink-0", sev.border, sev.color)}>Resolver</Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}