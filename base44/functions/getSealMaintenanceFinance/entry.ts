import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { priceMovement } from '../../shared/sealFinancePricing.ts';
import { computeFinancialReport } from '../../shared/sealFinanceReport.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const filters = await req.json().catch(() => ({}));
    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) return Response.json({ error: 'Filtros inválidos' }, { status: 400 });
    const keys = ['corridor', 'sealType', 'startDate', 'endDate', 'technician', 'terminal', 'maintenanceType'];
    if (keys.some((key) => filters[key] != null && typeof filters[key] !== 'string')) return Response.json({ error: 'Filtros inválidos' }, { status: 400 });
    for (const key of ['startDate', 'endDate']) {
      if (filters[key] && !/^\d{4}-\d{2}-\d{2}$/.test(filters[key])) return Response.json({ error: 'Data inválida' }, { status: 400 });
    }
    const query = { movement_type: 'saida', equipment_id: { $exists: true, $ne: '' }, quantity: { $gt: 0 } };
    if (filters.startDate || filters.endDate) {
      query.date = {};
      if (filters.startDate) query.date.$gte = filters.startDate;
      if (filters.endDate) query.date.$lte = filters.endDate;
    }
    const matches = (key, value) => !filters[key] || filters[key] === 'all' || filters[key] === value;
    const rows = [];
    let cursor;
    do {
      // Consultas sob RLS, sem service role: não alarga o acesso aos consumos nem ao cadastro.
      const page = await base44.entities.PartMovement.filter(query, { sort: '-date', limit: 100, cursor });
      const movements = page.items;
      const equipmentIds = [...new Set(movements.map((row) => row.equipment_id).filter(Boolean))];
      const partIds = [...new Set(movements.map((row) => row.part_id).filter(Boolean))];
      const [equipmentPage, partPage] = await Promise.all([
        equipmentIds.length ? base44.entities.Equipment.filter({ id: { $in: equipmentIds } }, { limit: 100 }) : { items: [] },
        partIds.length ? base44.entities.Part.filter({ id: { $in: partIds } }, { limit: 100 }) : { items: [] },
      ]);
      const equipmentMap = new Map(equipmentPage.items.map((row) => [row.id, row]));
      const partMap = new Map(partPage.items.map((row) => [row.id, row]));
      for (const movement of movements) {
        const equipment = equipmentMap.get(movement.equipment_id) || {};
        const part = partMap.get(movement.part_id) || {};
        const row = {
          equipment_id: movement.equipment_id,
          equipment_number: equipment.equipment_number || movement.equipment_name || '—',
          equipment_name: equipment.name || movement.equipment_name || '',
          seal_type: equipment.seal_type || '—', supplier: equipment.supplier || '—',
          corridor: equipment.corridor || movement.site || '—',
          location: equipment.current_location || equipment.location || '—',
          part_id: movement.part_id, part_name: movement.part_name || part.name || '—',
          part_code: movement.part_code || part.code || '', part_category: part.category || '',
          ...priceMovement(movement, part),
          date: movement.date, maintenance_type: movement.maintenance_type || 'correctiva',
          technician_id: movement.technician_id, technician_name: movement.technician_name || '—',
        };
        if (matches('corridor', row.corridor) && matches('sealType', row.seal_type) && matches('technician', row.technician_name)
          && matches('terminal', row.location) && matches('maintenanceType', row.maintenance_type)) rows.push(row);
      }
      cursor = page.has_more ? page.next_cursor : null;
    } while (cursor);
    return Response.json(computeFinancialReport(rows), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro ao carregar os custos de manutenção' }, { status: 500 });
  }
}