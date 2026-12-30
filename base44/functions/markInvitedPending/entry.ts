import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Chamado pelo administrador logo após inviteUser. Marca o utilizador recém-criado
// como approval_status = 'pending', para que o checkInvitedEmail valide o convite
// na altura de definir a palavra-passe. Tenta várias vezes porque a criação do
// utilizador pelo inviteUser pode ser ligeiramente assíncrona.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);

    // Apenas administradores podem marcar convites.
    const caller = await base44.auth.me().catch(() => null);
    if (!caller || caller.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const email = (body?.email || '').trim().toLowerCase();
    if (!email) return Response.json({ error: 'Email obrigatório' }, { status: 400 });

    let user = null;
    for (let i = 0; i < 6; i++) {
      const users = await base44.asServiceRole.entities.User.filter({ email });
      user = Array.isArray(users) ? users[0] : null;
      if (user) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    if (!user) {
      return Response.json(
        { success: false, error: 'user_not_found' },
        { status: 404 }
      );
    }

    // Não reabre convites já utilizados ou rejeitados.
    if (user.approval_status === 'approved' || user.approval_status === 'rejected') {
      return Response.json({ success: true, already: user.approval_status });
    }

    await base44.asServiceRole.entities.User.update(user.id, {
      approval_status: 'pending',
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}