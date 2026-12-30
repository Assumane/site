import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { format } from "date-fns";
import { History, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AutomationLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    base44.entities.AutomationLog.list("-created_date", 100).then(setLogs).catch(() => {}).finally(() => setLoading(false));
    const unsub = base44.entities.AutomationLog.subscribe((e) => {
      if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 100));
    });
    return unsub;
  }, []);

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 overflow-hidden">
      <div className="p-4 border-b border-slate-700 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><History className="w-5 h-5 text-blue-400" /> Histórico de Execuções</h2>
        <span className="text-xs text-slate-400">{logs.length} registos</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left">
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Data/Hora</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Automação</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Entidade</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Estado</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Acções</th>
              <th className="px-3 py-2 text-xs font-medium text-slate-400">Detalhes</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-3 py-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-blue-400 mx-auto" /></td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">Nenhuma execução registada</td></tr>
            ) : logs.map(l => (
              <tr key={l.id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                <td className="px-3 py-2.5 text-slate-400 text-xs">{l.timestamp ? format(new Date(l.timestamp), "dd/MM/yy HH:mm:ss") : "—"}</td>
                <td className="px-3 py-2.5 text-white">{l.automation_name || "—"}</td>
                <td className="px-3 py-2.5 text-slate-300 text-xs">{l.trigger_entity || "—"}</td>
                <td className="px-3 py-2.5">
                  <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1", l.status === "success" ? "text-emerald-400 bg-emerald-500/10" : "text-red-400 bg-red-500/10")}>
                    {l.status === "success" ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}{l.status === "success" ? "Sucesso" : "Falhou"}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-slate-300 text-xs">{l.actions_executed || 0}/{l.total_actions || 0}</td>
                <td className="px-3 py-2.5 text-slate-400 text-xs max-w-[300px] truncate">{l.error || l.details || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}