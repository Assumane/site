import { useState } from "react";
import { ShieldCheck, Loader2, Fingerprint, AlertTriangle, Lock } from "lucide-react";
import { getDeviceInfo } from "@/lib/authUtils";
import { base44 } from "@/api/base44Client";

export default function MFAVerification({ user, onVerify }) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [attempts, setAttempts] = useState(user?.login_attempts || 0);
  const info = getDeviceInfo();

  const isLocked = user?.locked_until && new Date(user.locked_until) > new Date();
  const remainingLock = isLocked ? Math.ceil((new Date(user.locked_until) - new Date()) / 60000) : 0;

  const handleVerify = async () => {
    if (code.length !== 6 || isLocked) return;
    setLoading(true);
    setError(null);
    try {
      const success = await onVerify(code);
      if (!success) {
        setAttempts(a => a + 1);
        setError("Código incorrecto. Tente novamente.");
        setCode("");
      }
    } catch { setError("Erro na verificação. Tente novamente."); }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 p-4">
      <div className="bg-slate-900 rounded-2xl border border-slate-700 p-8 max-w-md w-full shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            {isLocked ? <Lock className="w-8 h-8 text-white" /> : <Fingerprint className="w-8 h-8 text-white" />}
          </div>
          <h1 className="text-xl font-bold text-white">Verificação em Duas Etapas</h1>
          <p className="text-sm text-slate-400 mt-1">
            {isLocked ? `Conta bloqueada durante ${remainingLock} min por tentativas falhadas.` : "Insira o código de 6 dígitos da sua aplicação de autenticação"}
          </p>
        </div>
        {!isLocked && (
          <>
            <input
              type="text" inputMode="numeric" maxLength={6} value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && handleVerify()}
              className="w-full text-center text-3xl tracking-[0.5em] font-mono bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
              placeholder="000000" autoFocus disabled={loading}
            />
            {error && <p className="text-red-400 text-sm text-center mt-3 flex items-center justify-center gap-1"><AlertTriangle className="w-4 h-4" />{error}</p>}
            {attempts >= 3 && <p className="text-amber-400 text-xs text-center mt-2">{5 - attempts} tentativa(s) restante(s) antes do bloqueio.</p>}
            <button onClick={handleVerify} disabled={loading || code.length !== 6} className="w-full mt-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />} Verificar Código
            </button>
          </>
        )}
        {isLocked && (
          <div className="text-center py-4">
            <p className="text-red-400 text-sm mb-4">Aguarde {remainingLock} minuto(s) antes de tentar novamente.</p>
            <button onClick={() => base44.auth.logout()} className="text-slate-400 hover:text-white text-sm underline">Sair</button>
          </div>
        )}
        <p className="text-xs text-slate-500 text-center mt-4">A utilizar {info.browser} em {info.os} · {info.device}</p>
      </div>
    </div>
  );
}