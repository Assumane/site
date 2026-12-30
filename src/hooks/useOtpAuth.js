import { useState, useEffect, useCallback, useRef } from "react";
import { base44 } from "@/api/base44Client";
import otpSendError from "@/lib/otpSendError";
import {
  otpVerifiedKey,
  getOtpSessionId,
  setOtpSession,
  clearOtpSession,
} from "@/lib/otpSession";

// Strict MFA gate. Access is NEVER granted optimistically: on every mount we
// block (checking=true) until the server confirms a valid verified session.
// Only a server-validated UserSession (via checkOtpStatus) authorizes access
// without a fresh OTP. If the server is unreachable or rejects the session,
// we fail closed and require a new OTP.
export function useOtpAuth(user) {
  const [checking, setChecking] = useState(true);
  const [otpRequired, setOtpRequired] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [sending, setSending] = useState(false);
  const [expiresAt, setExpiresAt] = useState(null);
  const [retryAt, setRetryAt] = useState(null);
  const [error, setError] = useState(null);
  const userId = user?.id;
  const sendInFlight = useRef(null);

  const sendCode = useCallback(() => {
    if (!userId) return Promise.resolve({ success: false });
    if (sendInFlight.current?.userId === userId) return sendInFlight.current.promise;
    setSending(true);
    setError(null);
    const promise = (async () => {
      const applyFailure = (data, status) => {
        if (Number(data?.expires_in) > 0) {
          setExpiresAt(new Date(Date.now() + Number(data.expires_in) * 1000).toISOString());
        }
        const retrySeconds = Number(data?.retry_after) || (status === 429 ? 60 : 0);
        setRetryAt(retrySeconds > 0 ? Date.now() + retrySeconds * 1000 : null);
        setError(otpSendError(data || {}, status));
        return { success: false };
      };
      try {
        const res = await base44.functions.invoke("sendOtp", {});
        if (!res.data?.success) return applyFailure(res.data, res.status);
        const secs = Number(res.data.expires_in) > 0 ? Number(res.data.expires_in) : 180;
        setExpiresAt(new Date(Date.now() + secs * 1000).toISOString());
        setRetryAt(null);
        return { success: true };
      } catch (err) {
        return applyFailure(err?.response?.data || {}, err?.response?.status || err?.status);
      } finally {
        sendInFlight.current = null;
        setSending(false);
      }
    })();
    sendInFlight.current = { userId, promise };
    return promise;
  }, [userId]);

  // On user load: verify server-side BEFORE granting access. No optimistic
  // trust of sessionStorage — the UI stays blocked until the server answers.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setChecking(true);
    setOtpVerified(false);
    setOtpRequired(false);
    setExpiresAt(null);
    setRetryAt(null);

    (async () => {
      const sessionId = getOtpSessionId(userId);
      const hadLocal = sessionStorage.getItem(otpVerifiedKey(userId)) === "true";

      if (hadLocal && sessionId) {
        try {
          const res = await base44.functions.invoke("checkOtpStatus", {
            session_id: sessionId,
          });
          if (cancelled) return;
          if (res.data?.verified) {
            setOtpVerified(true);
            setChecking(false);
            return;
          }
        } catch {
          // Fall through — require a fresh OTP (fail closed).
        }
        if (cancelled) return;
        clearOtpSession(userId);
      }

      // Enviar uma única vez por utilizador, não a cada atualização do perfil.
      // O código mantém a validade de 3 minutos (180 segundos).
      setOtpRequired(true);
      setChecking(false);
      sendCode();
    })();

    return () => { cancelled = true; };
  }, [userId, sendCode]);

  const verifyCode = useCallback(async (code) => {
    try {
      const res = await base44.functions.invoke("verifyOtp", { code });
      if (res.data?.success) {
        setOtpSession(user.id, res.data.session_id);
        setOtpVerified(true);
        setOtpRequired(false);
        return { success: true };
      }
      return {
        success: false,
        error: res.data?.error || "invalid",
        attempts_left: res.data?.attempts_left,
      };
    } catch {
      return { success: false, error: "server_error" };
    }
  }, [user]);

  const logout = useCallback(async () => {
    if (user) {
      clearOtpSession(user.id);
      try {
        await base44.entities.AuditLog.create({
          event_type: "LOGOUT",
          action: "logout",
          user_id: user.id,
          user_name: user.full_name || user.email,
          user_email: user.email,
          user_role: user.role || "user",
          timestamp: new Date().toISOString(),
          module: "Autenticacao",
          details: "Logout durante verificação OTP",
        });
      } catch {}
    }
    base44.auth.logout();
  }, [user]);

  return { checking, otpRequired, otpVerified, sending, expiresAt, retryAt, error, sendCode, verifyCode, logout };
}