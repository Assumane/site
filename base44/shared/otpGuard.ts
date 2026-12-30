// Shared OTP/MFA session guard used by backend functions that perform sensitive
// operations. The platform session token alone does NOT prove the user completed
// the second factor — only a server-side UserSession record (created by verifyOtp)
// does. Backend functions call this before acting to enforce MFA at the trust
// boundary.
//
// If sessionId is provided, the session must match it exactly (used by
// checkOtpStatus to tie the client's verified state to a specific, revocable
// server session). If omitted, any active session for the user qualifies (used
// by sensitive backend functions that only need to know MFA was completed).
export async function isOtpSessionValid(base44, userId, sessionId) {
  if (!userId) return false;
  const query = { user_id: userId };
  if (sessionId) query.session_id = sessionId;
  const page = await base44.asServiceRole.entities.UserSession.filter(
    query,
    { sort: '-created_date', limit: 1 }
  );
  const session = page?.items?.[0];
  if (!session || session.logout_time) return false;
  const loginTime = new Date(session.login_time);
  if (isNaN(loginTime.getTime())) return false;
  const ageHours = (Date.now() - loginTime.getTime()) / 36e5;
  return ageHours <= 12;
}