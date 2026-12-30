import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { END_REASON_LABELS, ROLE_LABELS, DEVICE_ICONS } from "@/lib/auditUtils";
import { format } from "date-fns";
import { History } from "lucide-react";
import { cn } from "@/lib/utils";

const END_REASON_COLORS = {
  manual_logout: "text-emerald-400 bg-emerald-500/10",
  session_expired: "text-amber-400 bg-amber-500/10",
  forced_logout: "text-red-400 bg-red-500/10",
  connection_lost: "text-orange-400 bg-orange-500/10",
  unknown: "text-slate-400 bg-slate-500/10",
};

export default function SessionHistoryTable() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    base44.entities.UserSession.list("-created_date", 200).then(setSessions).catch(() => {}).finally(() => setLoading(false));
    const unsub = base44.entities.UserSession.subscribe((e) => {
      setSessions(prev => {
        if (e.type === "create") return [e.data, ...prev];
        if (e.type === "update") return prev.map(s => s.id === e.data.id ? e.data : s);
        if (e.type === "delete") return prev.filter(s => s.id !== e.data.id);
        return prev;
      });
    });
    return unsub;
  }, []);

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><History className="w-5 h-5 text-blue-400" /> Histórico de Sessões</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left">
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Utilizador</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Perfil</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Login</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Logout</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Duração</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">IP</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Cidade</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Dispositivo</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Browser</th>
              <th className="px-3 py-2.5 text-xs font-medium text-slate-400">Motivo Encerramento</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-500">A carregar...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-500">Nenhuma sessão registada</td></tr>
            ) : sessions.map(s => {
              const dur = s.duration_minutes != null ? `${s.duration_minutes}m` : s.logout_time ? `${Math.round((new Date(s.logout_time) - new Date(s.login_time)) / 60000)}m` : "—";
              return (
                <tr key={s.id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                  <td className="px-3 py-2.5 text-white">{s.user_name}</td>
                  <td className="px-3 py-2.5 text-slate-300 text-xs">{ROLE_LABELS[s.user_role] || s.user_role}</td>
                  <td className="px-3 py-2.5 text-slate-400 text-xs">{s.login_time ? format(new Date(s.login_time), "dd/MM/yy HH:mm") : "—"}</td>
                  <td className="px-3 py-2.5 text-slate-400 text-xs">{s.logout_time ? format(new Date(s.logout_time), "dd/MM/yy HH:mm") : "—"}</td>
                  <td className="px-3 py-2.5 text-slate-300 text-xs">{dur}</td>
                  <td className="px-3 py-2.5 text-slate-400 font-mono text-xs">{s.ip_address || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-300 text-xs">{s.city || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-300 text-xs">{DEVICE_ICONS[s.device] || ""} {s.device || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-400 text-xs">{s.browser || "—"}</td>
                  <td className="px-3 py-2.5"><span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", END_REASON_COLORS[s.end_reason] || END_REASON_COLORS.unknown)}>{END_REASON_LABELS[s.end_reason] || s.end_reason || "—"}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}