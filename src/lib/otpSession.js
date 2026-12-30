// Centralized OTP session storage helpers. The verified flag in sessionStorage
// is only an optimistic UI cache — the authoritative check is the server-side
// UserSession record verified via the checkOtpStatus backend function.
export const otpVerifiedKey = (userId) => `otp_verified_${userId}`;
export const otpSessionKey = (userId) => `otp_session_${userId}`;

export function getOtpSessionId(userId) {
  if (!userId) return null;
  return sessionStorage.getItem(otpSessionKey(userId));
}

export function setOtpSession(userId, sessionId) {
  if (!userId || !sessionId) return;
  sessionStorage.setItem(otpVerifiedKey(userId), "true");
  sessionStorage.setItem(otpSessionKey(userId), sessionId);
}

export function clearOtpSession(userId) {
  if (!userId) return;
  sessionStorage.removeItem(otpVerifiedKey(userId));
  sessionStorage.removeItem(otpSessionKey(userId));
}