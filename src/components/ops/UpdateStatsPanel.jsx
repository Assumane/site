import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { FilePlus, FileEdit, FileX, Upload, Download, Import, FileOutput } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function UpdateStatsPanel() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 500).then(setLogs).catch(() => {});
    const unsub = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 500)); });
    return unsub;
  }, []);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const todayLogs = logs.filter(l => l.timestamp && new Date(l.timestamp).toDateString() === today);
    return {
      created: todayLogs.filter(l => l.action === "create").length,
      updated: todayLogs.filter(l => l.action === "update").length,
      deleted: todayLogs.filter(l => l.action === "delete").length,
      uploads: todayLogs.filter(l => l.action === "upload").length,
      downloads: todayLogs.filter(l => l.action === "download").length,
      imports: todayLogs.filter(l => l.action === "upload" && l.details?.includes("import")).length,
      exports: todayLogs.filter(l => l.action === "export").length,
      prints: todayLogs.filter(l => l.action === "print").length,
    };
  }, [logs]);

  const KPI = ({ icon: Icon, label, value, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-xl font-bold text-white">{value}</p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={FilePlus} label="Registos Criados" value={stats.created} color="bg-emerald-600" />
        <KPI icon={FileEdit} label="Registos Alterados" value={stats.updated} color="bg-blue-600" />
        <KPI icon={FileX} label="Registos Eliminados" value={stats.deleted} color="bg-red-600" />
        <KPI icon={FileOutput} label="Impressões" value={stats.prints} color="bg-purple-600" />
        <KPI icon={Upload} label="Uploads" value={stats.uploads} color="bg-amber-600" />
        <KPI icon={Download} label="Downloads" value={stats.downloads} color="bg-teal-600" />
        <KPI icon={Import} label="Importações" value={stats.imports} color="bg-indigo-600" />
        <KPI icon={FileOutput} label="Exportações" value={stats.exports} color="bg-pink-600" />
      </div>
    </div>
  );
}