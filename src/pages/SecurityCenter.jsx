import { useState, useEffect, useCallback } from "react";
import { useUserPermissions } from "@/lib/permissions";
import { base44 } from "@/api/base44Client";
import { Fingerprint, KeyRound, Monitor, Shield, Settings, History, ShieldCheck, AlertTriangle, Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import MFASetup from "@/components/auth/MFASetup";
import SessionManager from "@/components/auth/SessionManager";
import TrustedDevicesPanel from "@/components/auth/TrustedDevicesPanel";
import SecurityPolicyPanel from "@/components/auth/SecurityPolicyPanel";
import LoginAttemptsLog from "@/components/auth/LoginAttemptsLog";

const TABS = [
  { key: "overview", label: "Visão Geral", icon: Fingerprint },
  { key: "mfa", label: "MFA / 2FA", icon: KeyRound },
  { key: "sessions", label: "Sessões", icon: Monitor },
  { key: "devices", label: "Dispositivos", icon: Shield },
  { key: "attempts", label: "Tentativas", icon: History },
  { key: "policies", label: "Políticas", icon: Settings },
];

export default function SecurityCenter() {
  const { user, authLoading } = useUserPermissions();
  const [tab, setTab] = useState("overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loginAttempts, setLoginAttempts] = useState([]);

  const refreshUser = useCallback(async () => {
    await base44.auth.me();
    setRefreshKey(k => k + 1);
  }, []);

  useEffect(() => {
    if (user) base44.entities.LoginAttempt.list("-created_date", 100).then(setLoginAttempts).catch(() => {});
  }, [user]);

  if (authLoading) return <div className="flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;
  if (!user) return null;

  const failedToday = loginAttempts.filter(a => !a.success && a.timestamp && new Date(a.timestamp).toDateString() === new Date().toDateString()).length;
  const successToday = loginAttempts.filter(a => a.success && a.timestamp && new Date(a.timestamp).toDateString() === new Date().toDateString()).length;
  const newDevices = loginAttempts.filter(a => a.new_device).length;

  return (
    <div className="p-4 lg:p-6 space-y-4" key={refreshKey}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><Fingerprint className="w-5 h-5 text-white" /></div>
        <div>
          <h1 className="text-xl font-bold text-white">Central de Segurança</h1>
          <p className="text-sm text-slate-400">Autenticação, sessões e proteção do sistema</p>
        </div>
      </div>

      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl overflow-x-auto">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors", tab === t.key ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className={cn("rounded-xl border p-4 flex items-center gap-3", user.mfa_enabled ? "bg-emerald-900/20 border-emerald-700/40" : "bg-amber-900/20 border-amber-700/40")}>
              <ShieldCheck className={cn("w-6 h-6", user.mfa_enabled ? "text-emerald-400" : "text-amber-400")} />
              <div><p className="text-sm font-semibold text-white">{user.mfa_enabled ? "MFA Activado" : "MFA Desactivado"}</p><p className="text-xs text-slate-400">{user.mfa_enabled ? "Conta protegida" : "Recomendado activar"}</p></div>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 flex items-center gap-3"><KeyRound className="w-6 h-6 text-blue-400" /><div><p className="text-sm font-semibold text-white">{successToday}</p><p className="text-xs text-slate-400">Logins hoje</p></div></div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 flex items-center gap-3"><AlertTriangle className={cn("w-6 h-6", failedToday > 3 ? "text-red-400" : "text-slate-400")} /><div><p className="text-sm font-semibold text-white">{failedToday}</p><p className="text-xs text-slate-400">Falhas hoje</p></div></div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 flex items-center gap-3"><Users className="w-6 h-6 text-purple-400" /><div><p className="text-sm font-semibold text-white">{newDevices}</p><p className="text-xs text-slate-400">Novos dispositivos</p></div></div>
          </div>
          {user.last_login_date && (
            <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
              <h3 className="text-sm font-semibold text-white mb-2">Último Acesso</h3>
              <p className="text-sm text-slate-300">{new Date(user.last_login_date).toLocaleString("pt-PT")} · {user.last_login_device || "—"} · IP: {user.last_login_ip || "—"}</p>
            </div>
          )}
          <MFASetup user={user} onUserChange={refreshUser} />
        </div>
      )}
      {tab === "mfa" && <MFASetup user={user} onUserChange={refreshUser} />}
      {tab === "sessions" && <SessionManager user={user} />}
      {tab === "devices" && <TrustedDevicesPanel user={user} onUserChange={refreshUser} />}
      {tab === "attempts" && <LoginAttemptsLog user={user} />}
      {tab === "policies" && <SecurityPolicyPanel user={user} />}
    </div>
  );
}