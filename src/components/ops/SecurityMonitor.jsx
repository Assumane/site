import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldAlert, LogIn, Download, Upload, KeyRound, MonitorSmartphone, FileDown, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function SecurityMonitor() {
  const [logs, setLogs] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 300).then(setLogs).catch(() => {});
    base44.entities.SecurityAlert.list("-created_date", 50).then(setAlerts).catch(() => {});
    const u1 = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 300)); });
    const u2 = base44.entities.SecurityAlert.subscribe(e => { if (e.type === "create") setAlerts(prev => [e.data, ...prev].slice(0, 50)); });
    return () => { u1(); u2(); };
  }, []);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const logins = logs.filter(l => l.action === "login" && l.timestamp && new Date(l.timestamp).toDateString() === today);
    const failedLogins = logins.filter(l => l.details?.includes("falha") || l.details?.includes("failed"));
    const exports_ = logs.filter(l => l.action === "export");
    const downloads = logs.filter(l => l.action === "download");
    const uploads = logs.filter(l => l.action === "upload");
    const permChanges = logs.filter(l => l.action === "permission_change");
    const pwdChanges = logs.filter(l => l.action === "password_change");
    const uniqueIPs = new Set(logs.map(l => l.ip_address).filter(Boolean));
    const uniqueDevices = new Set(logs.map(l => `${l.user_id}-${l.device}-${l.browser}`).filter(Boolean));
    return { logins: logins.length, failed: failedLogins.length, exports: exports_.length, downloads: downloads.length, uploads: uploads.length, permChanges: permChanges.length, pwdChanges: pwdChanges.length, uniqueIPs: uniqueIPs.size, uniqueDevices: uniqueDevices.size };
  }, [logs]);

  const KPI = ({ icon: Icon, label, value, color, alert }) => (
    <div className={cn("bg-slate-800/60 rounded-xl p-3 border flex items-center gap-3", alert ? "border-red-500/50" : "border-slate-700/50")}>
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPI icon={LogIn} label="Tentativas Login" value={stats.logins} color="bg-blue-600" />
        <KPI icon={ShieldAlert} label="Logins Falhados" value={stats.failed} color={stats.failed > 5 ? "bg-red-600" : "bg-amber-600"} alert={stats.failed > 5} />
        <KPI icon={FileDown} label="Exportações" value={stats.exports} color="bg-purple-600" />
        <KPI icon={Download} label="Downloads" value={stats.downloads} color="bg-teal-600" />
        <KPI icon={Upload} label="Uploads" value={stats.uploads} color="bg-indigo-600" />
        <KPI icon={KeyRound} label="Alterações Permissões" value={stats.permChanges} color="bg-orange-600" />
        <KPI icon={KeyRound} label="Mudanças Palavra-passe" value={stats.pwdChanges} color="bg-amber-600" />
        <KPI icon={Globe} label="IPs Únicos" value={stats.uniqueIPs} color="bg-red-600" />
        <KPI icon={MonitorSmartphone} label="Novos Dispositivos" value={stats.uniqueDevices} color="bg-pink-600" />
        <KPI icon={ShieldAlert} label="Alertas Activos" value={alerts.filter(a => !a.resolved).length} color="bg-red-600" alert />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 max-h-[400px] overflow-y-auto">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-red-400" /> Alertas de Segurança</h3>
        {alerts.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Sem alertas</p> : alerts.map(a => (
          <div key={a.id} className={cn("rounded-lg p-2.5 border mb-2", a.severity === "critical" ? "bg-red-900/30 border-red-700/50" : a.severity === "high" ? "bg-orange-900/30 border-orange-700/50" : "bg-amber-900/30 border-amber-700/50")}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-white">{a.details || a.alert_type}</span>
              <span className="text-xs text-slate-400">{a.timestamp ? format(new Date(a.timestamp), "dd/MM HH:mm") : ""}</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">{a.user_name} · {a.ip_address || "—"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}