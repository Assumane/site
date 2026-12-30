import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Valida publicamente o estado de um e-mail relativamente ao convite/conta.
// Retorna status:
//   invited    — utilizador convidado (pendente ou legado sem senha) — pode definir senha
//   approved   — conta já activa — não pode recriar senha aqui
//   rejected   — acesso recusado
//   inactive   — conta suspensa (active === false)
//   not_found  — sem convite (bloqueia registo público)
// Resposta mínima (sem dados sensíveis).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const email = (body?.email || '').trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Email inválido' }, { status: 400 });
    }

    const users = await base44.asServiceRole.entities.User.filter({ email });
    const user = Array.isArray(users) ? users[0] : null;

    let status = 'not_found';
    if (user) {
      if (user.active === false) status = 'inactive';
      else if (user.approval_status === 'approved') status = 'approved';
      else if (user.approval_status === 'rejected') status = 'rejected';
      else status = 'invited'; // pending ou legado sem senha
    }

    return Response.json({ status, invited: status === 'invited' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}