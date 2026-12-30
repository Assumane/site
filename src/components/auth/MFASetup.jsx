import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { base44 } from "@/api/base44Client";
import { generateSecret, getOtpAuthUrl, verifyTOTP, getDeviceInfo } from "@/lib/authUtils";
import { KeyRound, ShieldCheck, Loader2, Check, AlertTriangle, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MFASetup({ user, onUserChange }) {
  const [step, setStep] = useState(user?.mfa_enabled ? "enabled" : "idle");
  const [secret, setSecret] = useState(user?.mfa_secret || "");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleEnable = () => {
    const s = generateSecret();
    setSecret(s);
    setStep("qr");
  };

  const handleVerifySetup = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    setError(null);
    const valid = await verifyTOTP(secret, code);
    if (valid) {
      const info = getDeviceInfo();
      const trusted = [{ fingerprint: info.fingerprint, name: `${info.device} · ${info.browser}`, added_at: new Date().toISOString() }];
      await base44.auth.updateMe({ mfa_enabled: true, mfa_secret: secret, trusted_devices: JSON.stringify(trusted) });
      setStep("enabled");
      onUserChange?.();
    } else setError("Código incorrecto. Verifique a hora do dispositivo e tente novamente.");
    setLoading(false);
  };

  const handleDisable = async () => {
    setLoading(true);
    await base44.auth.updateMe({ mfa_enabled: false, mfa_secret: "", trusted_devices: "[]" });
    setStep("idle");
    setSecret("");
    setCode("");
    onUserChange?.();
    setLoading(false);
  };

  if (step === "enabled") {
    return (
      <div className="bg-slate-800/40 rounded-xl border border-emerald-700/40 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center"><ShieldCheck className="w-5 h-5 text-white" /></div>
          <div><h3 className="font-semibold text-white">MFA Activado</h3><p className="text-xs text-slate-400">A sua conta está protegida com autenticação em duas etapas.</p></div>
        </div>
        <button onClick={handleDisable} disabled={loading} className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium flex items-center gap-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />} Desactivar MFA
        </button>
      </div>
    );
  }

  if (step === "qr") {
    return (
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-6">
        <h3 className="font-semibold text-white mb-2 flex items-center gap-2"><Smartphone className="w-5 h-5 text-blue-400" /> Configurar MFA</h3>
        <p className="text-sm text-slate-400 mb-4">Escaneie o QR code com a sua aplicação de autenticação (Google Authenticator, Authy, etc.)</p>
        <div className="flex flex-col items-center gap-4">
          <div className="bg-white p-4 rounded-xl"><QRCodeSVG value={getOtpAuthUrl(secret, user?.email || "")} size={180} /></div>
          <div className="text-xs text-slate-400 text-center"><p>Ou insira manualmente:</p><p className="font-mono text-slate-300 mt-1 break-all max-w-xs">{secret}</p></div>
          <div className="w-full max-w-xs">
            <input type="text" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} placeholder="Código de verificação" className="w-full text-center text-2xl tracking-[0.3em] font-mono bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500" />
            {error && <p className="text-red-400 text-sm text-center mt-2 flex items-center justify-center gap-1"><AlertTriangle className="w-4 h-4" />{error}</p>}
            <button onClick={handleVerifySetup} disabled={loading || code.length !== 6} className="w-full mt-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Verificar e Activar
            </button>
            <button onClick={() => setStep("idle")} className="w-full mt-2 text-slate-400 hover:text-white text-sm">Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-slate-600 rounded-lg flex items-center justify-center"><KeyRound className="w-5 h-5 text-white" /></div>
        <div><h3 className="font-semibold text-white">MFA Desactivado</h3><p className="text-xs text-slate-400">Active a autenticação em duas etapas para maior segurança.</p></div>
      </div>
      <button onClick={handleEnable} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium flex items-center gap-2"><KeyRound className="w-4 h-4" /> Activar MFA</button>
    </div>
  );
}