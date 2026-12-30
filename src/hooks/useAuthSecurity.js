import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { getDeviceFingerprint, getDeviceInfo, verifyTOTP } from "@/lib/authUtils";

export function useAuthSecurity(user) {
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const deviceFingerprint = getDeviceFingerprint();

  useEffect(() => {
    if (!user || mfaVerified) return;
    const checkMFA = async () => {
      if (user.mfa_enabled && user.mfa_secret) {
        try {
          const trusted = JSON.parse(user.trusted_devices || "[]");
          const isTrusted = trusted.some(d => (typeof d === "string" ? d : d.fingerprint) === deviceFingerprint);
          if (!isTrusted) setMfaRequired(true);
        } catch { setMfaRequired(true); }
      }
    };
    checkMFA();
  }, [user, mfaVerified, deviceFingerprint]);

  const verifyMFA = useCallback(async (code) => {
    if (!user?.mfa_secret) return false;
    const valid = await verifyTOTP(user.mfa_secret, code);
    if (valid) {
      const info = getDeviceInfo();
      const trusted = (() => { try { return JSON.parse(user.trusted_devices || "[]"); } catch { return []; } })();
      if (!trusted.some(d => (typeof d === "string" ? d : d.fingerprint) === deviceFingerprint)) {
        trusted.push({ fingerprint: deviceFingerprint, name: `${info.device} · ${info.browser}`, added_at: new Date().toISOString() });
      }
      await base44.auth.updateMe({ trusted_devices: JSON.stringify(trusted), login_attempts: 0, locked_until: null });
      setMfaVerified(true);
      setMfaRequired(false);
      return true;
    }
    // Increment failed attempts
    const attempts = (user.login_attempts || 0) + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : null;
    await base44.auth.updateMe({ login_attempts: attempts, locked_until: lockUntil });
    return false;
  }, [user, deviceFingerprint]);

  const logout = useCallback(() => {
    base44.auth.logout();
  }, []);

  return { mfaRequired, mfaVerified, verifyMFA, deviceFingerprint, logout };
}