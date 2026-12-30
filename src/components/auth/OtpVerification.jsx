import { useState, useEffect, useRef } from "react";
import { ShieldCheck, Loader2, Mail, AlertTriangle, Lock, LogOut, RefreshCw } from "lucide-react";

export default function OtpVerification({
  user,
  expiresAt,
  retryAt,
  sending,
  error: sendError,
  onVerify,
  onResend,
  onLogout,
}) {
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [attemptsLeft, setAttemptsLeft] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const inputsRef = useRef([]);

  // Contador regressivo de expiração
  const [timeLeft, setTimeLeft] = useState(0);
  const [retryLeft, setRetryLeft] = useState(0);
  useEffect(() => {
    const update = () => {
      setTimeLeft(expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)) : 0);
      setRetryLeft(retryAt ? Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)) : 0);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, retryAt]);

  // Auto-focus no primeiro campo
  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  const isExpired = timeLeft <= 0 && !!expiresAt;
  const canResend = (!expiresAt || isExpired || blocked) && retryLeft === 0 && !sending && !loading;

  const handleVerify = async (codeStr) => {
    const fullCode = codeStr || code.join("");
    if (fullCode.length !== 6 || blocked || loading || sending || isExpired || !expiresAt) return;

    setLoading(true);
    setError(null);
    const result = await onVerify(fullCode);
    setLoading(false);

    if (!result.success) {
      if (result.error === "expired") {
        setError("Este código expirou. Solicite um novo código.");
      } else if (result.error === "blocked") {
        setBlocked(true);
        setError("Excedeu o limite de tentativas. Solicite um novo código.");
      } else if (result.error === "invalid") {
        setError("Código de autenticação inválido. Verifique o código e tente novamente.");
        setAttemptsLeft(result.attempts_left);
      } else {
        setError("Erro na verificação. Tente novamente.");
      }
      setCode(["", "", "", "", "", ""]);
      inputsRef.current[0]?.focus();
    }
  };

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);

    if (digit && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
    if (digit && index === 5) {
      handleVerify(newCode.join(""));
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
    if (e.key === "Enter" && code.join("").length === 6) {
      handleVerify();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length > 0) {
      const newCode = pasted.split("").concat(["", "", "", "", "", ""].slice(pasted.length)).slice(0, 6);
      setCode(newCode);
      if (pasted.length === 6) handleVerify(pasted);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setError(null);
    const result = await onResend();
    if (result?.success) {
      setBlocked(false);
      setAttemptsLeft(null);
      setCode(["", "", "", "", "", ""]);
      inputsRef.current[0]?.focus();
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const displayError = error || sendError;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 p-4">
      <div className="bg-slate-900 rounded-2xl border border-slate-700 p-8 max-w-md w-full shadow-2xl">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            {blocked ? <Lock className="w-8 h-8 text-white" /> : <Mail className="w-8 h-8 text-white" />}
          </div>
          <h1 className="text-xl font-bold text-white">Verificação de Autenticação</h1>
          <p className="text-sm text-slate-400 mt-2">
            {sending ? "A enviar o código de autenticação..." : expiresAt
              ? "Enviámos um código de autenticação para o seu e-mail registado."
              : "Solicite um código de autenticação para o seu e-mail registado."}
          </p>
        </div>

        {/* Contador */}
        {expiresAt && !blocked && (
          <div className="text-center mb-4">
            {isExpired ? (
              <p className="text-red-400 text-sm font-medium">O código expirou</p>
            ) : (
              <p className="text-slate-300 text-sm">
                Código válido por:{" "}
                <span className="text-blue-400 font-mono font-bold">{formatTime(timeLeft)}</span>
              </p>
            )}
          </div>
        )}

        {/* Campos de entrada */}
        {!blocked && (
          <div className="flex justify-center gap-2 mb-4" onPaste={handlePaste}>
            {code.map((digit, i) => (
              <input
                key={i}
                ref={(el) => (inputsRef.current[i] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                disabled={loading || isExpired || sending || !expiresAt}
                className="w-11 h-14 text-center text-2xl font-mono font-bold bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-40"
              />
            ))}
          </div>
        )}

        {/* Erro */}
        {displayError && (
          <p className="text-red-400 text-sm text-center mb-4 flex items-center justify-center gap-1.5">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {displayError}
          </p>
        )}

        {/* Tentativas restantes */}
        {attemptsLeft !== null && attemptsLeft > 0 && !blocked && (
          <p className="text-amber-400 text-xs text-center mb-3">
            {attemptsLeft} tentativa(s) restante(s) antes do bloqueio.
          </p>
        )}

        {/* Botão Validar */}
        {!blocked && (
          <button
            onClick={() => handleVerify()}
            disabled={loading || code.join("").length !== 6 || isExpired || sending || !expiresAt}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-colors flex items-center justify-center gap-2 mb-3"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
            Validar Código
          </button>
        )}

        {/* Reenviar / Solicitar Novo Código */}
        <button
          onClick={handleResend}
          disabled={!canResend}
          className={`w-full ${
            blocked ? "bg-blue-600 hover:bg-blue-500 text-white font-medium py-3" : "text-slate-400 hover:text-white py-2"
          } disabled:opacity-40 text-sm rounded-xl flex items-center justify-center gap-2 transition-colors`}
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {retryLeft > 0 ? `Reenviar em ${formatTime(retryLeft)}` : blocked
            ? "Solicitar Novo Código" : expiresAt ? "Reenviar Código" : "Enviar Código"}
        </button>

        {/* Sair */}
        <button
          onClick={onLogout}
          className="w-full text-slate-500 hover:text-slate-300 text-sm py-2 flex items-center justify-center gap-2 mt-2"
        >
          <LogOut className="w-4 h-4" />
          Sair
        </button>
      </div>
    </div>
  );
}