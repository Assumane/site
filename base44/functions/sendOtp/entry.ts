import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { waitUntil } from 'base44:runtime';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(error => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ success: false, error: 'unauthorized' }, { status: 401 });

    // Rate limit: one new code per 60 seconds per user.
    const recentPage = await base44.asServiceRole.entities.OtpCode.filter(
      { user_id: user.id },
      { sort: '-created_date', limit: 1 }
    );
    const recent = recentPage?.items?.[0];
    const now = new Date();
    const ageSeconds = recent ? (now.getTime() - new Date(recent.created_date).getTime()) / 1000 : Infinity;
    if (ageSeconds < 60) {
      const remaining = recent.used === false
        ? Math.max(0, Math.floor((new Date(recent.expires_at).getTime() - now.getTime()) / 1000))
        : 0;
      const retryAfter = Math.max(1, Math.ceil(60 - ageSeconds));
      return Response.json({
        success: false,
        error: 'rate_limited',
        retry_after: retryAfter,
        ...(remaining > 0 ? { expires_in: remaining } : {}),
      }, { status: 429, headers: { 'Retry-After': String(retryAfter) } });
    }

    let expiresAt = new Date(now.getTime() + 180 * 1000);

    // Gerar código de 6 dígitos com gerador criptográfico (replaces Math.random).
    // Rejection sampling removes modulo bias for a uniform 6-digit space.
    const rand = new Uint32Array(1);
    let raw;
    do {
      crypto.getRandomValues(rand);
      raw = rand[0];
    } while (raw >= 4000000000); // 4e9 % 1e6 == 0 → uniform mod 1e6
    const code = String(raw % 1000000).padStart(6, '0');

    // Hash do código (SHA-256) — nunca armazenar em texto simples
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(code));
    const codeHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    // Um envio pendente não é verificável e não invalida o código anterior.
    const otp = await base44.asServiceRole.entities.OtpCode.create({
      user_id: user.id,
      user_email: user.email,
      user_name: user.full_name || user.email,
      code_hash: codeHash,
      expires_at: expiresAt.toISOString(),
      attempts: 0,
      max_attempts: 5,
      used: true,
    });

    try {
      const result = await base44.integrations.Core.SendEmail({
        to: user.email,
        template_name: 'OtpCode',
        from_name: 'SIGMA-MECTS, SA',
        category: 'transactional',
        variables: {
          code,
          user_name: user.full_name || 'Utilizador',
          expiry_minutes: 3,
        },
      });
      const delivery = result?.data ?? result;
      if (delivery?.success === false) {
        const reason = ['unsubscribed', 'bounced', 'spam'].includes(delivery.reason)
          ? delivery.reason : 'rejected';
        console.error('OTP email rejected', { reason });
        return Response.json({ success: false, error: 'email_failed', reason, retry_after: 60 }, { status: 502 });
      }
    } catch (emailError) {
      console.error('OTP email request failed', {
        status: emailError?.status || emailError?.response?.status,
        reason: emailError?.response?.data?.reason || 'email_failed',
      });
      return Response.json({ success: false, error: 'email_failed', retry_after: 60 }, { status: 502 });
    }

    // A validade começa apenas após o serviço aceitar o e-mail.
    expiresAt = new Date(Date.now() + 180 * 1000);
    await base44.asServiceRole.entities.OtpCode.updateMany(
      { user_id: user.id, used: false, id: { $ne: otp.id } },
      { $set: { used: true } }
    );
    await base44.asServiceRole.entities.OtpCode.update(otp.id, {
      used: false,
      expires_at: expiresAt.toISOString(),
    });

    // Registar auditoria (pós-resposta, não bloqueia a resposta)
    const auditBase = {
      action: 'login',
      user_id: user.id,
      user_name: user.full_name || user.email,
      user_email: user.email,
      user_role: user.role || 'user',
      timestamp: now.toISOString(),
      module: 'Autenticacao',
    };
    waitUntil(base44.asServiceRole.entities.AuditLog.create({
      ...auditBase,
      event_type: 'LOGIN_STARTED',
      details: 'Login iniciado: credenciais validadas, aguarda verificação OTP',
    }));
    waitUntil(base44.asServiceRole.entities.AuditLog.create({
      ...auditBase,
      event_type: 'OTP_SENT',
      details: 'Código OTP enviado para o e-mail registado',
    }));

    return Response.json({ success: true, expires_at: expiresAt.toISOString(), expires_in: 180 });
  } catch (error) {
    const status = error?.status || error?.response?.status;
    console.error('OTP request failed', { status, message: error.message });
    if (status === 429) {
      return Response.json({ success: false, error: 'rate_limited', retry_after: 60 }, { status: 429 });
    }
    return Response.json({ success: false, error: 'server_error' }, { status: 500 });
  }
}