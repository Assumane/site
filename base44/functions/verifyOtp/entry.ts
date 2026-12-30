import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { waitUntil } from 'base44:runtime';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ success: false, error: 'unauthorized' }, { status: 401 });

    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ success: false, error: 'invalid_request' }, { status: 400 });
    }

    const code = (body?.code || '').toString().replace(/\D/g, '');
    if (code.length !== 6) {
      return Response.json({ success: false, error: 'invalid_format' }, { status: 400 });
    }

    const now = new Date();

    // Procurar código ativo (não utilizado) mais recente
    const otpPage = await base44.asServiceRole.entities.OtpCode.filter(
      { user_id: user.id, used: false },
      { sort: '-created_date', limit: 1 }
    );
    const otp = otpPage?.items?.[0];

    if (!otp) {
      return Response.json({ success: false, error: 'expired' });
    }

    // Verificar expiração
    if (new Date(otp.expires_at) < now) {
      return Response.json({ success: false, error: 'expired' });
    }

    // Limite global de tentativas por utilizador/janela de tempo: se 3+ códigos
    // foram exaustos (atingiram o máximo de tentativas) nos últimos 15 minutos,
    // recusar nova verificação — impede força-bruta através de múltiplos códigos.
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const recentBlocked = await base44.asServiceRole.entities.OtpCode.count({
      user_id: user.id,
      attempts: { $gte: 5 },
      created_date: { $gte: fifteenMinAgo },
    });
    if (recentBlocked >= 3) {
      return Response.json({ success: false, error: 'too_many_attempts' });
    }

    // Hash do código introduzido
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(code));
    const inputHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    const auditBase = {
      action: 'login',
      user_id: user.id,
      user_name: user.full_name || user.email,
      user_email: user.email,
      user_role: user.role || 'user',
      timestamp: now.toISOString(),
      module: 'Autenticacao',
    };

    if (inputHash === otp.code_hash) {
      // Validação bem-sucedida
      await base44.asServiceRole.entities.OtpCode.update(otp.id, {
        used: true,
        verified_at: now.toISOString(),
      });
      // Create a server-side verified session marker so the MFA state is
      // server-authoritative (not just client sessionStorage). The client
      // must present this session_id to checkOtpStatus to be considered verified.
      const sessionId = `otp-${crypto.randomUUID()}`;
      await base44.asServiceRole.entities.UserSession.create({
        user_id: user.id,
        user_name: user.full_name || user.email,
        user_email: user.email,
        user_role: user.role || 'user',
        session_id: sessionId,
        login_time: now.toISOString(),
      });
      waitUntil(base44.asServiceRole.entities.AuditLog.create({
        ...auditBase,
        event_type: 'OTP_VERIFIED',
        details: 'Validação OTP bem-sucedida: acesso concedido',
      }));
      return Response.json({ success: true, session_id: sessionId });
    }

    // Validação falhada — incremento atómico ($inc) para evitar condição de
    // corrida (TOCTOU): pedidos concorrentes que leem o mesmo valor de
    // `attempts` cada um gastaria apenas 1 tentativa, permitindo força-bruta.
    const maxAttempts = otp.max_attempts || 5;
    await base44.asServiceRole.entities.OtpCode.updateMany(
      { id: otp.id, used: false },
      { $inc: { attempts: 1 } }
    );
    // Re-ler para obter o contador autoritativo após o incremento atómico.
    const updatedPage = await base44.asServiceRole.entities.OtpCode.filter(
      { id: otp.id },
      { limit: 1 }
    );
    const updated = updatedPage?.items?.[0];
    const newAttempts = updated?.attempts || 1;
    const isBlocked = newAttempts >= maxAttempts;
    if (isBlocked) {
      await base44.asServiceRole.entities.OtpCode.updateMany(
        { id: otp.id, used: false },
        { $set: { used: true } }
      );
    }

    waitUntil(base44.asServiceRole.entities.AuditLog.create({
      ...auditBase,
      event_type: 'OTP_FAILED',
      details: `Validação OTP falhada: tentativa ${newAttempts} de ${maxAttempts}`,
    }));

    if (isBlocked) {
      waitUntil(base44.asServiceRole.entities.AuditLog.create({
        ...auditBase,
        event_type: 'OTP_BLOCKED',
        details: `Bloqueio temporário: excedeu ${maxAttempts} tentativas. Novo código obrigatório.`,
      }));
      return Response.json({ success: false, error: 'blocked' });
    }

    return Response.json({
      success: false,
      error: 'invalid',
      attempts_left: maxAttempts - newAttempts,
    });
  } catch (error) {
    return Response.json({ success: false, error: error.message }, { status: 500 });
  }
}