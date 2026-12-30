import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Server, Database, Mail, Save, Cloud, MessageSquare, Video, Brain, Search, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { "Servidor Web": Server, "Base de Dados": Database, "Email": Mail, "Backup": Save, "API": Cloud, "Chat": MessageSquare, "Videoconferência": Video, "IA": Brain, "Pesquisa": Search, "Notificações": Bell };
const STATUS_CFG = { online: { dot: "bg-emerald-500", text: "text-emerald-400", label: "Online", bg: "bg-emerald-500/10" }, degraded: { dot: "bg-amber-500", text: "text-amber-400", label: "Degradado", bg: "bg-amber-500/10" }, offline: { dot: "bg-red-500", text: "text-red-400", label: "Offline", bg: "bg-red-500/10" } };

export default function ServicesMonitor() {
  const m = useOpsMetrics();
  const online = m.services.filter(s => s.status === "online").length;
  const degraded = m.services.filter(s => s.status === "degraded").length;
  const offline = m.services.filter(s => s.status === "offline").length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-emerald-500/10 rounded-xl p-3 border border-emerald-500/30 text-center"><p className="text-2xl font-bold text-emerald-400">{online}</p><p className="text-xs text-slate-400">🟢 Online</p></div>
        <div className="bg-amber-500/10 rounded-xl p-3 border border-amber-500/30 text-center"><p className="text-2xl font-bold text-amber-400">{degraded}</p><p className="text-xs text-slate-400">🟡 Degradado</p></div>
        <div className="bg-red-500/10 rounded-xl p-3 border border-red-500/30 text-center"><p className="text-2xl font-bold text-red-400">{offline}</p><p className="text-xs text-slate-400">🔴 Offline</p></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {m.services.map(s => {
          const Icon = ICONS[s.name] || Server;
          const st = STATUS_CFG[s.status];
          return (
            <div key={s.name} className={cn("rounded-xl border p-4 flex items-center gap-3", st.bg, "border-slate-700/50")}>
              <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", s.status === "online" ? "bg-emerald-600" : s.status === "degraded" ? "bg-amber-600" : "bg-red-600")}><Icon className="w-5 h-5 text-white" /></div>
              <div className="flex-1"><p className="text-sm font-medium text-white">{s.name}</p><p className="text-xs text-slate-400">Uptime: {s.uptime} · {s.latency}ms</p></div>
              <div className="flex items-center gap-2"><span className={cn("w-2.5 h-2.5 rounded-full", st.dot, s.status !== "online" && "animate-pulse")} /><span className={cn("text-xs font-medium", st.text)}>{st.label}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}