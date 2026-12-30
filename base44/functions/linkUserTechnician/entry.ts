import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Associação permanente entre conta de utilizador (User) e ficha de técnico (Technician).
// Apenas admin/super_admin. Vincula por IDs únicos (user_id + technician_id), nunca por nome/e-mail.
// Espelha assigned_user_id nas WorkOrders do técnico (imposição RLS server-side).
// Regista AuditLog (quem e quando). Impede duplicação nos dois sentidos.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return Response.json({ error: 'Forbidden — apenas administradores podem vincular contas' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'link';
    const admin = base44.asServiceRole;
    const now = new Date().toISOString();
    const actor = user.full_name || user.email;

    if (action === 'link') {
      const { technician_id, user_id } = body;
      if (!technician_id || !user_id) {
        return Response.json({ error: 'technician_id e user_id são obrigatórios' }, { status: 400 });
      }

      const technician = await admin.entities.Technician.get(technician_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!technician) return Response.json({ error: 'Técnico não encontrado' }, { status: 404 });

      const targetUser = await admin.entities.User.get(user_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!targetUser) return Response.json({ error: 'Utilizador não encontrado' }, { status: 404 });

      // Impede: conta já vinculada a outro técnico
      const { items: conflictTechs } = await admin.entities.Technician.filter(
        { user_id, id: { $ne: technician_id } },
        { limit: 50 }
      );
      if (conflictTechs.length > 0) {
        return Response.json({
          error: 'Esta conta já está vinculada a outro técnico: ' + conflictTechs.map((t) => t.name).join(', '),
          conflict: true,
        }, { status: 409 });
      }

      // Impede: técnico já vinculado a outra conta (desvincular primeiro)
      if (technician.user_id && technician.user_id !== user_id) {
        return Response.json({
          error: 'Este técnico já está vinculado a outra conta. Desvincule primeiro.',
          conflict: true,
        }, { status: 409 });
      }

      const normalizedEmail = (targetUser.email || '').trim().toLowerCase();
      const updated = await admin.entities.Technician.update(technician_id, {
        user_id,
        corporate_email: normalizedEmail,
      });

      // Espelhar assigned_user_id nas WorkOrders do técnico (imposição RLS server-side)
      await admin.entities.WorkOrder.updateMany(
        { technician_id },
        { $set: { assigned_user_id: user_id } }
      ).catch(() => {});

      await admin.entities.AuditLog.create({
        user_id: user.id,
        user_name: actor,
        action: 'update',
        entity_type: 'Technician',
        record_id: technician_id,
        record_name: technician.name,
        timestamp: now,
        new_values: JSON.stringify({ user_id, corporate_email: normalizedEmail }),
        details: `Vinculação conta→técnico efectuada por ${actor}`,
      }).catch(() => {});

      return Response.json({ ok: true, technician: updated, action: 'link' });
    }

    if (action === 'unlink') {
      const { technician_id } = body;
      if (!technician_id) return Response.json({ error: 'technician_id é obrigatório' }, { status: 400 });

      const technician = await admin.entities.Technician.get(technician_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!technician) return Response.json({ error: 'Técnico não encontrado' }, { status: 404 });
      if (!technician.user_id) return Response.json({ error: 'Técnico sem vinculação activa' }, { status: 400 });

      const previousUserId = technician.user_id;
      const updated = await admin.entities.Technician.update(technician_id, {
        user_id: '',
        corporate_email: '',
      });

      // Limpar assigned_user_id nas WorkOrders que apontavam para a conta desvinculada
      await admin.entities.WorkOrder.updateMany(
        { technician_id, assigned_user_id: previousUserId },
        { $set: { assigned_user_id: '' } }
      ).catch(() => {});

      await admin.entities.AuditLog.create({
        user_id: user.id,
        user_name: actor,
        action: 'update',
        entity_type: 'Technician',
        record_id: technician_id,
        record_name: technician.name,
        timestamp: now,
        old_values: JSON.stringify({ user_id: previousUserId, corporate_email: technician.corporate_email }),
        details: `Desvinculação conta←técnico efectuada por ${actor}`,
      }).catch(() => {});

      return Response.json({ ok: true, technician: updated, action: 'unlink' });
    }

    return Response.json({ error: 'Acção inválida (link|unlink)' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}