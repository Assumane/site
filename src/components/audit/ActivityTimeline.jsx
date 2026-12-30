import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { ACTION_VERBS, ACTION_DOT_COLORS, ROLE_LABELS } from "@/lib/auditUtils";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";

export default function ActivityTimeline() {
  const [logs, setLogs] = useState([]);
  const feedRef = useRef(null);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 50).then(setLogs).catch(() => {});
    const unsub = base44.entities.AuditLog.subscribe((e) => {
      if (e.type === "create") {
        setLogs(prev => [e.data, ...prev].slice(0, 50));
      }
    });
    return unsub;
  }, []);

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Activity className="w-5 h-5 text-blue-400" /> Atividade em Tempo Real</h2>
        <span className="text-xs text-emerald-400 flex items-center gap-1"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Live</span>
      </div>
      <div ref={feedRef} className="space-y-1 max-h-[600px] overflow-y-auto">
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">Nenhuma atividade registada</p>
        ) : logs.map((l, i) => (
          <div key={l.id || i} className="flex items-start gap-3 py-1.5 hover:bg-slate-700/30 rounded-lg px-2 transition-colors">
            <div className="flex flex-col items-center flex-shrink-0">
              <div className={cn("w-2.5 h-2.5 rounded-full", ACTION_DOT_COLORS[l.action] || "bg-slate-500")} />
              {i < logs.length - 1 && <div className="w-px h-full bg-slate-700 mt-1" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-500 font-mono">{l.timestamp ? format(new Date(l.timestamp), "HH:mm:ss") : "—"}</span>
                <span className="text-xs text-slate-400">{l.timestamp ? format(new Date(l.timestamp), "dd/MM") : ""}</span>
                <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-white text-[10px] font-bold">{(l.user_name || "?")[0].toUpperCase()}</div>
                <span className="text-sm font-medium text-white">{l.user_name}</span>
                <span className="text-xs text-slate-500">({ROLE_LABELS[l.user_role] || l.user_role})</span>
              </div>
              <p className="text-sm text-slate-300 mt-0.5">
                {ACTION_VERBS[l.action] || l.action} <span className="font-medium text-blue-300">{l.record_name || l.entity_type || l.page || ""}</span>
              </p>
              {(l.ip_address || l.city) && (
                <p className="text-xs text-slate-500 mt-0.5">📍 {l.city || "—"} · IP: {l.ip_address || "—"}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}