import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Shield, Trash2, Smartphone, Monitor, Globe, Clock } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function TrustedDevicesPanel({ user, onUserChange }) {
  const [devices, setDevices] = useState(() => { try { return JSON.parse(user?.trusted_devices || "[]"); } catch { return []; } });
  const [loading, setLoading] = useState(false);

  const handleRemove = async (fingerprint) => {
    setLoading(true);
    const updated = devices.filter(d => (typeof d === "string" ? d : d.fingerprint) !== fingerprint);
    setDevices(updated);
    await base44.auth.updateMe({ trusted_devices: JSON.stringify(updated) });
    onUserChange?.();
    setLoading(false);
  };

  return (
    <div className="space-y-3">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="font-semibold text-white flex items-center gap-2 mb-1"><Shield className="w-5 h-5 text-emerald-400" /> Dispositivos Confiáveis</h3>
        <p className="text-xs text-slate-400 mb-3">Dispositivos autorizados a aceder sem verificação MFA adicional. Dispositivos novos exigem verificação OTP.</p>
        {devices.length === 0 ? <p className="text-sm text-slate-500 text-center py-6">Nenhum dispositivo confiável registado.</p> : (
          <div className="space-y-2">
            {devices.map((d, i) => {
              const fp = typeof d === "string" ? d : d.fingerprint;
              const name = typeof d === "string" ? "Dispositivo" : d.name;
              const added = typeof d === "string" ? null : d.added_at;
              return (
                <div key={fp + i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-700/30 border border-slate-700/50">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">{name.includes("Smartphone") ? <Smartphone className="w-4 h-4 text-white" /> : <Monitor className="w-4 h-4 text-white" />}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white">{name}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-500"><Clock className="w-3 h-3" />{added ? format(new Date(added), "dd/MM/yyyy HH:mm") : "—"}</div>
                  </div>
                  <button onClick={() => handleRemove(fp)} disabled={loading} className="p-2 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-400 flex-shrink-0"><Trash2 className="w-4 h-4" /></button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="bg-amber-900/20 border border-amber-700/40 rounded-xl p-3 text-xs text-amber-200">
        <strong>Funcionalidade Premium — Login Inteligente:</strong> Se iniciar sessão a partir de um dispositivo não listado, o sistema solicita verificação adicional (OTP/MFA). A IA detecta padrões suspeitos (logins simultâneos, horários invulgares) e gera alertas.
      </div>
    </div>
  );
}