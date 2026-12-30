import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { writeAudit } from '../../shared/auditLog.ts';

// Registo de reparação de selo (canal sancionado para o técnico).
// Apenas escreve campos de reparação (status, repair_date, repair_notes, damage_type,
// repair_parts_used) — nunca toca em corredor, localização, tipo, fabricante ou identificação.
// Deduz consumíveis do stock e cria a movimentação de saída associada, tudo no service role,
// de modo a que o técnico (sem permissão directa de update/create) só consiga alterar o
// activo através deste canal controlado. Regista todas as tentativas no centro de auditoria.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { equipment_id, damage_type, repair_parts, notes, repair_date } = body;

    const svc = base44.asServiceRole;
    const actor = user.full_name || user.email || 'utilizador';
    const now = new Date().toISOString();

    // Guarda de perfil: técnico/gestor/admin/super_admin podem registar reparações.
    const allowedRoles = ['tecnico', 'gestor', 'admin', 'super_admin'];
    if (!allowedRoles.includes(user.role)) {
      await writeAudit(svc, {
        user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
        action: 'update', entity_type: 'Equipment',
        details: 'Tentativa não autorizada de registar reparação (perfil ' + (user.role || 'desconhecido') + ')',
        timestamp: now,
      });
      return Response.json({ error: 'Perfil sem permissão para registar reparações' }, { status: 403 });
    }

    if (!equipment_id) return Response.json({ error: 'equipment_id é obrigatório' }, { status: 400 });
    if (!repair_date) return Response.json({ error: 'repair_date é obrigatório' }, { status: 400 });

    const parts = Array.isArray(repair_parts) ? repair_parts : [];

    const eq = await svc.entities.Equipment.get(equipment_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!eq) return Response.json({ error: 'Selo não encontrado' }, { status: 404 });

    const eligible = ['entrada', 'por-reparar', 'sob-manutencao'];
    if (!eligible.includes(eq.status)) {
      await writeAudit(svc, {
        user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
        action: 'update', entity_type: 'Equipment', record_id: eq.id, record_name: eq.equipment_number || eq.name,
        details: 'Tentativa bloqueada: selo não elegível para reparação (estado ' + eq.status + ')',
        timestamp: now,
      });
      return Response.json({ error: 'Este selo não está elegível para reparação (estado actual: ' + eq.status + ')' }, { status: 400 });
    }

    for (const rp of parts) {
      if (!rp.part_id || !rp.quantity || rp.quantity <= 0) {
        return Response.json({ error: 'Consumível inválido' }, { status: 400 });
      }
      const part = await svc.entities.Part.get(rp.part_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!part) return Response.json({ error: 'Consumível não encontrado' }, { status: 404 });
      if ((part.current_stock || 0) < rp.quantity) {
        return Response.json({ error: 'Stock insuficiente para "' + (part.name || part.code) + '"' }, { status: 400 });
      }
    }

    const oldValues = JSON.stringify({ status: eq.status, repair_date: eq.repair_date, repair_notes: eq.repair_notes, damage_type: eq.damage_type });

    const updateData = {
      status: 'reparado',
      repair_date,
      repair_notes: typeof notes === 'string' ? notes : '',
      repair_parts_used: parts.length > 0 ? JSON.stringify(parts.map(p => ({ part_id: p.part_id, quantity: p.quantity }))) : '',
    };
    if (damage_type) updateData.damage_type = damage_type;

    await svc.entities.Equipment.update(equipment_id, updateData);

    const lowStock = [];
    for (const rp of parts) {
      const part = await svc.entities.Part.get(rp.part_id);
      const newStock = Math.max(0, (part.current_stock || 0) - rp.quantity);
      await svc.entities.Part.update(rp.part_id, {
        current_stock: newStock,
        last_usage_date: repair_date,
      });
      await svc.entities.PartMovement.create({
        part_id: rp.part_id,
        part_name: part.name,
        part_code: part.code,
        movement_type: 'saida',
        quantity: rp.quantity,
        unit_cost: part.cost || part.last_purchase_price || 0,
        total_cost: (part.cost || part.last_purchase_price || 0) * rp.quantity,
        date: repair_date,
        time: new Date().toISOString().split('T')[1]?.split('Z')[0] || '',
        equipment_id: eq.id,
        equipment_name: eq.name || eq.equipment_number,
        maintenance_type: 'correctiva',
        site: eq.corridor || '',
        reason: 'Reparação do selo ' + (eq.equipment_number || eq.id),
        technician_id: user.id,
        technician_name: user.full_name || '',
        justification: 'Reparação registada por ' + actor,
      });
      if (newStock <= (part.min_stock || 0) && (part.min_stock || 0) > 0) {
        lowStock.push({ name: part.name, stock: newStock });
      }
    }

    await writeAudit(svc, {
      user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
      action: 'update', entity_type: 'Equipment', record_id: eq.id, record_name: eq.equipment_number || eq.name,
      old_values: oldValues,
      new_values: JSON.stringify(updateData),
      details: 'Reparação registada por ' + actor + ' (' + user.role + ')',
      timestamp: now,
    });

    return Response.json({
      success: true,
      equipment_id: eq.id,
      equipment_number: eq.equipment_number,
      status: 'reparado',
      parts_used: parts.length,
      low_stock: lowStock,
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}