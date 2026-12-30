const money = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const sumCost = (rows) => money(rows.reduce((total, row) => total + row.total_cost, 0));
const interventionKey = (row) => `${row.equipment_id}||${row.date || ''}`;

function breakdown(rows, key, select) {
  const groups = new Map();
  for (const row of rows) {
    const value = select(row) || '—';
    if (!groups.has(value)) groups.set(value, { [key]: value, cost: 0, count: 0 });
    const group = groups.get(value);
    group.cost += row.total_cost;
    group.count += 1;
  }
  return [...groups.values()].map((group) => ({ ...group, cost: money(group.cost) })).sort((a, b) => b.cost - a.cost);
}

function partBreakdown(rows, byQuantity = false) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.part_id;
    if (!groups.has(key)) groups.set(key, { name: row.part_name || '—', code: row.part_code || '', quantity: 0, cost: 0 });
    const group = groups.get(key);
    group.quantity += row.quantity;
    group.cost += row.total_cost;
  }
  return [...groups.values()].map((group) => ({ ...group, cost: money(group.cost) })).sort((a, b) => byQuantity ? b.quantity - a.quantity : b.cost - a.cost);
}

function perSealBreakdown(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.equipment_id;
    if (!groups.has(key)) groups.set(key, {
      equipment_id: key, equipment_number: row.equipment_number, seal_type: row.seal_type,
      supplier: row.supplier, corridor: row.corridor, totalCost: 0, partsDetail: [], dates: new Set(),
    });
    const group = groups.get(key);
    group.totalCost += row.total_cost;
    group.dates.add(row.date || '');
    group.partsDetail.push({ date: row.date, part_name: row.part_name, part_code: row.part_code,
      quantity: row.quantity, unit_cost: row.unit_cost, line_cost: row.total_cost,
      technician: row.technician_name, price_source: row.price_source });
  }
  return [...groups.values()].map(({ dates, ...group }) => ({ ...group, totalCost: money(group.totalCost), interventions: dates.size })).sort((a, b) => b.totalCost - a.totalCost);
}

export function computeFinancialReport(input) {
  const rows = input.filter((row) => row.part_id && row.quantity > 0);
  const priced = rows.filter((row) => row.total_cost > 0);
  const catalog = rows.filter((row) => row.price_source === 'cadastro_actual');
  const totalCost = sumCost(rows);
  const sealsRepaired = new Set(rows.map((row) => row.equipment_id)).size;
  const totalInterventions = new Set(rows.map(interventionKey)).size;
  const byTechnician = breakdown(rows, 'technician', (row) => row.technician_name).map((group) => {
    const matching = rows.filter((row) => (row.technician_name || '—') === group.technician);
    return { ...group, count: matching.filter((row) => row.total_cost > 0).length, parts: matching.reduce((total, row) => total + row.quantity, 0) };
  });
  const bySupplier = breakdown(priced, 'supplier', (row) => row.supplier).map((group) => ({
    ...group, seals: new Set(priced.filter((row) => (row.supplier || '—') === group.supplier).map((row) => row.equipment_id)).size,
  }));
  const byPartType = breakdown(rows, 'category', (row) => row.part_category).map((group) => ({
    ...group, quantity: rows.filter((row) => (row.part_category || '—') === group.category).reduce((total, row) => total + row.quantity, 0),
  }));
  return {
    summary: {
      totalCost, sealsRepaired, totalInterventions,
      totalPartsQty: rows.reduce((total, row) => total + row.quantity, 0),
      avgCostPerSeal: sealsRepaired ? totalCost / sealsRepaired : 0,
      avgCostPerIntervention: totalInterventions ? totalCost / totalInterventions : 0,
      partsWithoutPrice: rows.filter((row) => !row.unit_cost).map((row) => ({ name: row.part_name, code: row.part_code, date: row.date })),
      catalogPricedMovements: catalog.length,
      catalogValuationCost: sumCost(catalog),
    },
    bySealType: breakdown(priced, 'type', (row) => row.seal_type),
    bySupplier,
    byCorridor: breakdown(priced, 'corridor', (row) => row.corridor),
    byTerminal: breakdown(priced, 'terminal', (row) => row.location),
    byTechnician, byPartType,
    mostUsedParts: partBreakdown(rows, true),
    partsByFinancialImpact: partBreakdown(priced),
    monthlyEvolution: breakdown(priced.filter((row) => /^\d{4}-\d{2}/.test(row.date || '')), 'month', (row) => row.date.slice(0, 7)).sort((a, b) => a.month.localeCompare(b.month)),
    perSeal: perSealBreakdown(rows),
  };
}