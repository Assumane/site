import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Settings, Save, Loader2, Shield, Clock, KeyRound, Lock, Globe, Smartphone, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_POLICY = {
  policy_name: "default", max_login_attempts: 5, lockout_duration_minutes: 15, session_timeout_minutes: 30,
  mfa_required: false, trusted_device_expiry_days: 30, password_min_length: 8,
  password_require_special: true, password_require_numbers: true, password_require_uppercase: true,
  password_expiry_days: 90, captcha_after_attempts: 3, new_device_requires_otp: true,
  unusual_location_alert: true, simultaneous_login_alert: true, off_hours_alert: true,
  off_hours_start: 22, off_hours_end: 7,
};

export default function SecurityPolicyPanel({ user }) {
  const [policy, setPolicy] = useState(DEFAULT_POLICY);
  const [policyId, setPolicyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  useEffect(() => {
    base44.entities.SecurityPolicy.list().then(data => {
      if (data.length > 0) { setPolicy(data[0]); setPolicyId(data[0].id); }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (policyId) await base44.entities.SecurityPolicy.update(policyId, policy);
      else { const created = await base44.entities.SecurityPolicy.create(policy); setPolicyId(created.id); }
    } catch {}
    setSaving(false);
  };

  const update = (key, value) => setPolicy(p => ({ ...p, [key]: value }));

  if (loading) return <div className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin text-blue-400 mx-auto" /></div>;

  const Toggle = ({ label, value, onChange, icon: Icon }) => (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-700/30 border border-slate-700/50">
      {Icon && <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />}
      <span className="text-sm text-slate-300 flex-1">{label}</span>
      <button onClick={() => onChange(!value)} disabled={!isAdmin} className={cn("w-10 h-6 rounded-full transition-colors relative", value ? "bg-emerald-600" : "bg-slate-600", !isAdmin && "opacity-50")}>
        <div className={cn("absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform", value ? "left-[18px]" : "left-0.5")} />
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-white flex items-center gap-2"><Settings className="w-5 h-5 text-blue-400" /> Políticas de Segurança</h3>
          {isAdmin && <button onClick={handleSave} disabled={saving} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium flex items-center gap-1.5">{saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Guardar</button>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><Lock className="w-3 h-3" /> Máx. Tentativas Login</label><input type="number" value={policy.max_login_attempts} onChange={e => update("max_login_attempts", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Bloqueio (min)</label><input type="number" value={policy.lockout_duration_minutes} onChange={e => update("lockout_duration_minutes", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Timeout Sessão (min)</label><input type="number" value={policy.session_timeout_minutes} onChange={e => update("session_timeout_minutes", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><KeyRound className="w-3 h-3" /> Tamanho Mín. Password</label><input type="number" value={policy.password_min_length} onChange={e => update("password_min_length", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><KeyRound className="w-3 h-3" /> Expiração Password (dias)</label><input type="number" value={policy.password_expiry_days} onChange={e => update("password_expiry_days", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
          <div className="p-3 rounded-lg bg-slate-700/30 border border-slate-700/50"><label className="text-xs text-slate-400 flex items-center gap-1"><Globe className="w-3 h-3" /> Captcha após tentativas</label><input type="number" value={policy.captcha_after_attempts} onChange={e => update("captcha_after_attempts", +e.target.value)} disabled={!isAdmin} className="w-full mt-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm" /></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <Toggle label="MFA obrigatório (todos)" icon={Shield} value={policy.mfa_required} onChange={v => update("mfa_required", v)} />
          <Toggle label="Novo dispositivo exige OTP" icon={Smartphone} value={policy.new_device_requires_otp} onChange={v => update("new_device_requires_otp", v)} />
          <Toggle label="Alerta: localização invulgar" icon={Globe} value={policy.unusual_location_alert} onChange={v => update("unusual_location_alert", v)} />
          <Toggle label="Alerta: logins simultâneos" icon={Users} value={policy.simultaneous_login_alert} onChange={v => update("simultaneous_login_alert", v)} />
          <Toggle label="Alerta: acesso fora do horário" icon={Clock} value={policy.off_hours_alert} onChange={v => update("off_hours_alert", v)} />
          <Toggle label="Password: exigir caracteres especiais" icon={KeyRound} value={policy.password_require_special} onChange={v => update("password_require_special", v)} />
        </div>
      </div>
      {!isAdmin && <p className="text-xs text-slate-500 text-center">Apenas administradores podem alterar políticas de segurança.</p>}
    </div>
  );
}