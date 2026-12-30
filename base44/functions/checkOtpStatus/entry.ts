import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { isOtpSessionValid } from '../../shared/otpGuard.ts';

// Server-authoritative OTP/MFA status check. The client no longer trusts
// sessionStorage alone: a verified session must exist server-side (a UserSession
// record created by verifyOtp matching the supplied session_id, still open and
// within the session window).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ success: true, verified: false }, { status: 401 });

    let body;
    try { body = await req.json(); } catch { body = {}; }

    const sessionId = (body?.session_id || '').toString().trim();
    // Without a presented session_id, the user is not considered verified —
    // this ties the client gate to a specific, revocable server session.
    if (!sessionId) return Response.json({ success: true, verified: false });

    const verified = await isOtpSessionValid(base44, user.id, sessionId);
    return Response.json({ success: true, verified });
  } catch (error) {
    return Response.json({ success: true, verified: false, error: error.message }, { status: 500 });
  }
}