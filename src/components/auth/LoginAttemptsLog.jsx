import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { History, CheckCircle2, XCircle, MonitorSmartphone, Globe, Clock } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function LoginAttemptsLog({ user }) {
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin" || user?.role === "auditor";

  useEffect(() => {
    const filter = isAdmin ? {} : { user_id: user?.id };
    base44.entities.LoginAttempt.list("-created_date", isAdmin ? 100 : 50).then(data => {
      const filtered = isAdmin ? data : data.filter(a => a.user_id === user?.id);
      setAttempts(filtered);
    }).catch(() => {}).finally(() => setLoading(false));
    const unsub = base44.entities.LoginAttempt.subscribe(e => { if (e.type === "create") setAttempts(prev => [e.data, ...prev].slice(0, 100)); });
    return unsub;
  }, [user, isAdmin]);

  return (
    <div className="space-y-3">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <h3 className="font-semibold text-white flex items-center gap-2 mb-3"><History className="w-5 h-5 text-blue-400" /> Registo de Tentativas de Login</h3>
        {loading ? <p className="text-center text-slate-500 py-4">A carregar...</p> : attempts.length === 0 ? <p className="text-center text-slate-500 py-6">Nenhuma tentativa registada.</p> : (
          <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
            {attempts.map(a => (
              <div key={a.id} className={cn("flex items-center gap-3 p-2.5 rounded-lg border", a.success ? "bg-emerald-900/20 border-emerald-700/30" : "bg-red-900/20 border-red-700/30")}>
                {a.success ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm text-white">{a.user_name || a.user_email || "—"}</span>{a.new_device && <span className="text-xs px-1.5 py-0.5 rounded bg-amber-600/30 text-amber-300">Novo Dispositivo</span>}{a.unusual_location && <span className="text-xs px-1.5 py-0.5 rounded bg-red-600/30 text-red-300">Local Invulgar</span>}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="flex items-center gap-1"><MonitorSmartphone className="w-3 h-3" />{a.device || "—"} · {a.browser || "—"}</span>
                    {a.ip_address && <span className="flex items-center gap-1"><Globe className="w-3 h-3" />{a.ip_address}</span>}
                    {a.city && <span>· {a.city}</span>}
                    {a.mfa_used && <span>· MFA</span>}
                    {!a.success && a.failure_reason && <span>· {a.failure_reason}</span>}
                  </div>
                </div>
                <span className="text-xs text-slate-500 flex items-center gap-1 flex-shrink-0"><Clock className="w-3 h-3" />{a.timestamp ? format(new Date(a.timestamp), "dd/MM HH:mm:ss") : "—"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}