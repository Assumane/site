import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Monitor, LogOut, Clock, Globe, Smartphone } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function SessionManager({ user }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSessions = async () => {
    try {
      const data = await base44.entities.UserSession.list("-created_date", 50);
      setSessions(data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadSessions();
    const unsub = base44.entities.UserSession.subscribe(e => {
      if (e.type === "create") setSessions(prev => [e.data, ...prev].slice(0, 50));
      if (e.type === "delete") setSessions(prev => prev.filter(s => s.id !== e.data.id));
    });
    return unsub;
  }, []);

  const handleTerminate = async (session) => {
    if (session.user_id === user?.id && session.end_reason) return;
    await base44.entities.UserSession.update(session.id, { logout_time: new Date().toISOString(), end_reason: "forced_logout" });
    loadSessions();
  };

  const activeSessions = sessions.filter(s => !s.logout_time);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-emerald-500/10 rounded-xl border border-emerald-500/30 p-4"><p className="text-2xl font-bold text-emerald-400">{activeSessions.length}</p><p className="text-xs text-slate-400">Sessões Activas</p></div>
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-4"><p className="text-2xl font-bold text-white">{sessions.length}</p><p className="text-xs text-slate-400">Total Registado</p></div>
      </div>
      {loading ? <p className="text-center text-slate-500 py-4">A carregar...</p> : (
        <div className="space-y-2">
          {sessions.map(s => {
            const isActive = !s.logout_time;
            const canTerminate = isAdmin || s.user_id === user?.id;
            return (
              <div key={s.id} className={cn("rounded-xl border p-3 flex items-center gap-3", isActive ? "bg-slate-800/40 border-slate-700/50" : "bg-slate-800/20 border-slate-700/30 opacity-60")}>
                <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0", isActive ? "bg-emerald-600" : "bg-slate-600")}><Smartphone className="w-4 h-4 text-white" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium text-white">{s.user_name}</span>{isActive && <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />}</div>
                  <p className="text-xs text-slate-400 truncate">{s.device || "—"} · {s.browser || "—"} · {s.os || "—"}</p>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{s.login_time ? format(new Date(s.login_time), "dd/MM HH:mm") : "—"}</span>
                    {s.ip_address && <span className="flex items-center gap-1"><Globe className="w-3 h-3" />{s.ip_address}</span>}
                    {s.city && <span>· {s.city}</span>}
                    {s.duration_minutes && <span>· {s.duration_minutes} min</span>}
                  </div>
                </div>
                {canTerminate && isActive && <button onClick={() => handleTerminate(s)} className="px-2 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-400 text-xs font-medium flex items-center gap-1 flex-shrink-0"><LogOut className="w-3 h-3" /> Terminar</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}