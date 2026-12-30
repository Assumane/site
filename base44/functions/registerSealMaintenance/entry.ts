import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { writeAudit } from '../../shared/auditLog.ts';

// Canal sancionado para o histórico permanente de manutenção de selos.
// Acções:
//  - "entrada": cria uma nova SealMaintenanceEntry (contador individual), marca o selo
//    "sob-manutencao". Impede duplicação se já existir entrada aberta.
//  - "fecho": fecha a entrada aberta com reparação, teste e saída. Deduz consumíveis,
//    actualiza o selo para "reparado"/"disponivel"/"bloqueado", calcula indisponibilidade.
// O técnico escreve apenas via este canal (service role); não altera identificação,
// corredor, fabricante, tipo, QR ou transferências.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { action } = body;
    if (!action || !['entrada', 'fecho'].includes(action)) {
      return Response.json({ error: 'Acção inválida (use "entrada" ou "fecho")' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const actor = user.full_name || user.email || 'utilizador';
    const now = new Date().toISOString();

    const allowedRoles = ['tecnico', 'gestor', 'admin', 'super_admin'];
    if (!allowedRoles.includes(user.role)) {
      await writeAudit(svc, {
        user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
        action: 'create', entity_type: 'SealMaintenanceEntry',
        details: 'Tentativa não autorizada de registo de manutenção (perfil ' + (user.role || 'desconhecido') + ')',
        timestamp: now,
      });
      return Response.json({ error: 'Perfil sem permissão para registar manutenção' }, { status: 403 });
    }

    const equipment_id = body.equipment_id;
    if (!equipment_id) return Response.json({ error: 'equipment_id é obrigatório' }, { status: 400 });

    const eq = await svc.entities.Equipment.get(equipment_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!eq) return Response.json({ error: 'Selo não encontrado' }, { status: 404 });

    // ── ENTRADA ─────────────────────────────────────────────────────────────
    if (action === 'entrada') {
      // Impede duplicação: se já houver entrada aberta, não cria nova.
      const open = await svc.entities.SealMaintenanceEntry.filter({
        equipment_id: eq.id,
        status: { $in: ['aberta', 'em_diagnostico', 'em_reparacao'] },
      }, { limit: 1 });
      if (open && open.items && open.items.length > 0) {
        return Response.json({
          error: 'Já existe uma intervenção em curso para este selo. Feche a intervenção actual antes de abrir uma nova.',
          entry_id: open.items[0].id,
        }, { status: 409 });
      }

      // Conta entradas concluídas/canceladas para obter o próximo número sequencial.
      const existing = await svc.entities.SealMaintenanceEntry.filter({ equipment_id: eq.id }, { limit: 500 });
      const entry_number = (existing?.items?.length || 0) + 1;

      const entry_date = body.entry_date || now;
      const payload = {
        equipment_id: eq.id,
        equipment_number: eq.equipment_number,
        qr_code: eq.qr_code || '',
        seal_type: eq.seal_type,
        supplier: eq.supplier,
        model: eq.model || '',
        corridor: eq.corridor,
        location: eq.current_location || eq.location || '',
        entry_number,
        entry_date,
        reason: body.reason || '',
        damage_type: body.damage_type || '',
        damage_category: body.damage_category || '',
        damage_description: body.damage_description || '',
        physical_state: body.physical_state || '',
        functional_state: body.functional_state || '',
        technician_id: user.id,
        technician_name: actor,
        diagnosis_date: body.diagnosis_notes ? now : '',
        diagnosis_notes: body.diagnosis_notes || '',
        status: body.diagnosis_notes ? 'em_diagnostico' : 'aberta',
        created_by_id: user.id,
        created_by_name: actor,
        notes: body.notes || '',
      };

      const created = await svc.entities.SealMaintenanceEntry.create(payload);

      // Marca o selo como sob manutenção (apenas o estado, não identificaçao).
      await svc.entities.Equipment.update(eq.id, { status: 'sob-manutencao', last_maintenance: entry_date.split('T')[0] });

      await writeAudit(svc, {
        user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
        action: 'create', entity_type: 'SealMaintenanceEntry', record_id: created.id,
        record_name: eq.equipment_number || eq.name,
        new_values: JSON.stringify({ entry_number, entry_date, damage_type: payload.damage_type }),
        details: 'Nova entrada na manutenção #' + entry_number + ' registada por ' + actor,
        timestamp: now,
      });

      return Response.json({ success: true, entry_id: created.id, entry_number });
    }

    // ── FECHO ───────────────────────────────────────────────────────────────
    if (action === 'fecho') {
      const entry_id = body.entry_id;
      if (!entry_id) return Response.json({ error: 'entry_id é obrigatório para fecho' }, { status: 400 });

      const entry = await svc.entities.SealMaintenanceEntry.get(entry_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!entry) return Response.json({ error: 'Intervenção não encontrada' }, { status: 404 });
      if (entry.equipment_id !== eq.id) return Response.json({ error: 'Intervenção não pertence a este selo' }, { status: 400 });
      if (entry.status === 'concluida' || entry.status === 'cancelada') {
        return Response.json({ error: 'Intervenção já concluída' }, { status: 400 });
      }

      const clientParts = Array.isArray(body.repair_parts) ? body.repair_parts : [];

      // Valida consumíveis e resolve o preço unitário a partir do cadastro de peças
      // (fonte autoritativa). O utilizador NÃO introduz preços arbitrários.
      const lowStock = [];
      const partsWithoutPrice = [];
      const enrichedParts = [];
      let repair_cost = 0;

      for (const rp of clientParts) {
        if (!rp.part_id || !rp.quantity || rp.quantity <= 0) {
          return Response.json({ error: 'Consumível inválido' }, { status: 400 });
        }
        const part = await svc.entities.Part.get(rp.part_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!part) return Response.json({ error: 'Consumível não encontrado' }, { status: 404 });
        if ((part.current_stock || 0) < rp.quantity) {
          return Response.json({ error: 'Stock insuficiente para "' + (part.name || part.code) + '"' }, { status: 400 });
        }
        // Preço unitário do cadastro; 0 se não definido (sinalizado depois).
        const unit_cost = Number(part.cost) > 0 ? Number(part.cost) : (Number(part.last_purchase_price) > 0 ? Number(part.last_purchase_price) : 0);
        const line_cost = unit_cost * rp.quantity;
        repair_cost += line_cost;

        if (unit_cost === 0) {
          partsWithoutPrice.push({ name: part.name, code: part.code });
        }
        enrichedParts.push({
          part_id: rp.part_id,
          name: part.name || '',
          code: part.code || '',
          quantity: rp.quantity,
          unit_cost,
          total_cost: line_cost,
        });
      }

      const exit_date = body.exit_date || now;
      const downtime_days = Math.max(0, Math.round((new Date(exit_date).getTime() - new Date(entry.entry_date).getTime()) / 86400000));
      const exit_state = body.exit_state || 'reparado';
      const test_result = body.test_result || 'nao_aplicavel';
      const repair_success = exit_state === 'reparado' || exit_state === 'disponivel' || test_result === 'passou';

      const updateData = {
        repair_date: body.repair_date || exit_date,
        repair_technician_id: user.id,
        repair_technician_name: actor,
        repair_parts: enrichedParts.length > 0 ? JSON.stringify(enrichedParts) : '',
        repair_notes: body.repair_notes || '',
        repair_cost: repair_cost,
        repair_success,
        test_date: body.test_date || exit_date,
        test_technician_id: user.id,
        test_technician_name: actor,
        test_result,
        test_notes: body.test_notes || '',
        exit_date,
        exit_state,
        exit_technician_id: user.id,
        exit_technician_name: actor,
        downtime_days,
        status: 'concluida',
        approved_by: ['gestor', 'admin', 'super_admin'].includes(user.role) ? actor : '',
        approved_at: ['gestor', 'admin', 'super_admin'].includes(user.role) ? now : '',
      };

      await svc.entities.SealMaintenanceEntry.update(entry_id, updateData);

      // Deduz stock e cria movimentações (preço do cadastro como snapshot).
      for (const rp of enrichedParts) {
        const part = await svc.entities.Part.get(rp.part_id);
        const newStock = Math.max(0, (part.current_stock || 0) - rp.quantity);
        await svc.entities.Part.update(rp.part_id, { current_stock: newStock, last_usage_date: (body.repair_date || exit_date).split('T')[0] });
        await svc.entities.PartMovement.create({
          part_id: rp.part_id, part_name: part.name, part_code: part.code,
          movement_type: 'saida', quantity: rp.quantity,
          unit_cost: rp.unit_cost,
          total_cost: rp.total_cost,
          date: (body.repair_date || exit_date).split('T')[0],
          time: new Date().toISOString().split('T')[1]?.split('Z')[0] || '',
          equipment_id: eq.id, equipment_name: eq.name || eq.equipment_number,
          maintenance_type: 'correctiva', site: eq.corridor || '',
          reason: 'Reparação do selo ' + (eq.equipment_number || eq.id),
          technician_id: user.id, technician_name: actor,
          justification: 'Fecho de intervenção #' + entry.entry_number + ' por ' + actor,
        });
        if (newStock <= (part.min_stock || 0) && (part.min_stock || 0) > 0) {
          lowStock.push({ name: part.name, stock: newStock });
        }
      }

      // Actualiza o estado do selo conforme saída (não retira automaticamente).
      const eqStatus = exit_state === 'reparado' ? 'reparado'
        : exit_state === 'disponivel' ? 'disponivel'
        : exit_state === 'bloqueado' ? 'bloqueado'
        : exit_state === 'retirado' ? 'inutilizado'
        : eq.status;
      const eqUpdate = { status: eqStatus, last_maintenance: (body.repair_date || exit_date).split('T')[0] };
      if (body.damage_type) eqUpdate.damage_type = body.damage_type;
      if (body.repair_notes) eqUpdate.repair_notes = body.repair_notes;
      await svc.entities.Equipment.update(eq.id, eqUpdate);

      await writeAudit(svc, {
        user_id: user.id, user_name: actor, user_email: user.email, user_role: user.role,
        action: 'update', entity_type: 'SealMaintenanceEntry', record_id: entry_id,
        record_name: eq.equipment_number || eq.name,
        new_values: JSON.stringify({ status: 'concluida', exit_state, downtime_days, repair_cost }),
        details: 'Fecho de intervenção #' + entry.entry_number + ' por ' + actor + ' (' + user.role + ')',
        timestamp: now,
      });

      return Response.json({
        success: true,
        entry_id,
        equipment_id: eq.id,
        equipment_number: eq.equipment_number,
        status: eqStatus,
        downtime_days,
        parts_used: enrichedParts.length,
        repair_cost,
        low_stock: lowStock,
        parts_without_price: partsWithoutPrice,
      });
    }

    return Response.json({ error: 'Acção não reconhecida' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}