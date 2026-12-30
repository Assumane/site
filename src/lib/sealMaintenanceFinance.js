// Motor de cálculo financeiro consolidado de manutenção de selos SIGMA-MECTS.
// Fonte primária: PartMovement (movement_type='saida' com equipment_id),
// enriquecida com metadados do selo (Equipment). Esta fonte cobre TODOS os
// registos — antigos (registerRepair) e novos (registerSealMaintenance) —
// porque ambos criam movimentações de saída de stock com snapshot do preço.

function monthKey(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function interventionKey(m) {
  // Agrupa movimentações por selo + data para aproximar intervenções.
  return `${m.equipment_id}||${m.date || ""}`;
}

// Apenas movimentações com custo > 0 contribuem para os valores financeiros.
// Movimentações sem custo (peças sem preço) são sinalizadas à parte.
function costableMovements(movements) {
  return (movements || []).filter((m) => m.total_cost > 0);
}

// Todas as movimentações com peças (mesmo sem preço) contam para quantidades.
function allWithParts(movements) {
  return (movements || []).filter((m) => m.part_id && m.quantity > 0);
}

// ── KPIs consolidados ──────────────────────────────────────────────────────
export function computeFinancialSummary(movementsRaw) {
  const movements = allWithParts(movementsRaw);
  const costable = costableMovements(movementsRaw);

  const totalCost = costable.reduce((s, m) => s + (m.total_cost || 0), 0);
  const sealsRepaired = new Set(movements.map((m) => m.equipment_id).filter(Boolean)).size;

  // Intervenções: agrupar por selo + data (uma intervenção pode ter várias peças).
  const interventionSet = new Set(movements.map((m) => interventionKey(m)));
  const totalInterventions = interventionSet.size;

  const totalPartsQty = movements.reduce((s, m) => s + (Number(m.quantity) || 0), 0);

  const avgCostPerSeal = sealsRepaired > 0 ? totalCost / sealsRepaired : 0;
  const avgCostPerIntervention = totalInterventions > 0 ? totalCost / totalInterventions : 0;

  // Peças sem preço definido (unit_cost === 0).
  const partsWithoutPrice = [];
  movements.forEach((m) => {
    if (!m.unit_cost || m.unit_cost === 0) {
      partsWithoutPrice.push({ name: m.part_name, code: m.part_code, date: m.date });
    }
  });

  return {
    totalCost,
    sealsRepaired,
    totalInterventions,
    totalPartsQty,
    avgCostPerSeal,
    avgCostPerIntervention,
    partsWithoutPrice,
  };
}

// ── Custo por tipo de selo ─────────────────────────────────────────────────
export function costBySealType(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.seal_type || "—";
    if (!map[key]) map[key] = { type: key, cost: 0, count: 0 };
    map[key].cost += m.total_cost || 0;
    map[key].count += 1;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Custo por corredor ─────────────────────────────────────────────────────
export function costByCorridor(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.corridor || "—";
    if (!map[key]) map[key] = { corridor: key, cost: 0, count: 0 };
    map[key].cost += m.total_cost || 0;
    map[key].count += 1;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Custo por terminal / localização ───────────────────────────────────────
export function costByTerminal(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.location || "—";
    if (!map[key]) map[key] = { terminal: key, cost: 0, count: 0 };
    map[key].cost += m.total_cost || 0;
    map[key].count += 1;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Custo por técnico ──────────────────────────────────────────────────────
export function costByTechnician(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const allMov = allWithParts(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.technician_name || "—";
    if (!map[key]) map[key] = { technician: key, cost: 0, count: 0, parts: 0 };
    map[key].cost += m.total_cost || 0;
    map[key].count += 1;
  });
  // Conta peças por técnico a partir de todas as movimentações.
  allMov.forEach((m) => {
    const key = m.technician_name || "—";
    if (!map[key]) map[key] = { technician: key, cost: 0, count: 0, parts: 0 };
    map[key].parts += Number(m.quantity) || 0;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Peças mais utilizadas (quantidade) ─────────────────────────────────────
export function mostUsedParts(movementsRaw) {
  const movements = allWithParts(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.part_id || m.part_code || m.part_name;
    if (!map[key]) map[key] = { name: m.part_name || "—", code: m.part_code || "", quantity: 0, cost: 0 };
    map[key].quantity += Number(m.quantity) || 0;
    map[key].cost += Number(m.total_cost) || 0;
  });
  return Object.values(map).sort((a, b) => b.quantity - a.quantity);
}

// ── Peças com maior impacto financeiro ────────────────────────────────────
export function partsByFinancialImpact(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.part_id || m.part_code || m.part_name;
    if (!map[key]) map[key] = { name: m.part_name || "—", code: m.part_code || "", quantity: 0, cost: 0 };
    map[key].quantity += Number(m.quantity) || 0;
    map[key].cost += Number(m.total_cost) || 0;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Evolução mensal dos custos ─────────────────────────────────────────────
export function monthlyCostEvolution(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const k = monthKey(m.date);
    if (k === "—") return;
    if (!map[k]) map[k] = { month: k, cost: 0, count: 0 };
    map[k].cost += m.total_cost || 0;
    map[k].count += 1;
  });
  return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
}

// ── Relatório individual detalhado por selo ────────────────────────────────
export function perSealBreakdown(movementsRaw) {
  const movements = allWithParts(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.equipment_id;
    if (!key) return;
    if (!map[key]) {
      map[key] = {
        equipment_id: key,
        equipment_number: m.equipment_number || "—",
        seal_type: m.seal_type || "—",
        supplier: m.supplier || "—",
        corridor: m.corridor || "—",
        interventions: 0,
        totalCost: 0,
        partsDetail: [],
      };
    }
    map[key].totalCost += Number(m.total_cost) || 0;
    map[key].partsDetail.push({
      date: m.date,
      part_name: m.part_name,
      part_code: m.part_code,
      quantity: Number(m.quantity) || 0,
      unit_cost: Number(m.unit_cost) || 0,
      line_cost: Number(m.total_cost) || 0,
      technician: m.technician_name,
    });
  });
  // Conta intervenções por selo (agrupar por data).
  const intvBySeal = {};
  movements.forEach((m) => {
    if (!m.equipment_id) return;
    if (!intvBySeal[m.equipment_id]) intvBySeal[m.equipment_id] = new Set();
    intvBySeal[m.equipment_id].add(m.date || "");
  });
  Object.keys(map).forEach((id) => {
    map[id].interventions = intvBySeal[id] ? intvBySeal[id].size : 0;
  });
  return Object.values(map).sort((a, b) => b.totalCost - a.totalCost);
}

// ── Custo por fabricante (NUCTECH, JOINTECH) ───────────────────────────────
export function costBySupplier(movementsRaw) {
  const movements = costableMovements(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.supplier || "—";
    if (!map[key]) map[key] = { supplier: key, cost: 0, count: 0, seals: new Set() };
    map[key].cost += m.total_cost || 0;
    map[key].count += 1;
    if (m.equipment_id) map[key].seals.add(m.equipment_id);
  });
  return Object.values(map)
    .map(({ seals, ...rest }) => ({ ...rest, seals: seals.size }))
    .sort((a, b) => b.cost - a.cost);
}

// ── Custo por tipo de peça (categoria do cadastro) ─────────────────────────
export function costByPartType(movementsRaw) {
  const movements = allWithParts(movementsRaw);
  const map = {};
  movements.forEach((m) => {
    const key = m.part_category || "—";
    if (!map[key]) map[key] = { category: key, cost: 0, count: 0, quantity: 0 };
    map[key].cost += Number(m.total_cost) || 0;
    map[key].count += 1;
    map[key].quantity += Number(m.quantity) || 0;
  });
  return Object.values(map).sort((a, b) => b.cost - a.cost);
}

// ── Cálculo completo consolidado ───────────────────────────────────────────
export function computeFinancialReport(movementsRaw) {
  return {
    summary: computeFinancialSummary(movementsRaw),
    bySealType: costBySealType(movementsRaw),
    bySupplier: costBySupplier(movementsRaw),
    byCorridor: costByCorridor(movementsRaw),
    byTerminal: costByTerminal(movementsRaw),
    byTechnician: costByTechnician(movementsRaw),
    byPartType: costByPartType(movementsRaw),
    mostUsedParts: mostUsedParts(movementsRaw),
    partsByFinancialImpact: partsByFinancialImpact(movementsRaw),
    monthlyEvolution: monthlyCostEvolution(movementsRaw),
    perSeal: perSealBreakdown(movementsRaw),
  };
}

// Compatibilidade: mantém as funções exportadas usadas por outros módulos
// (ex.: sealReliability.js ainda chama entryRepairCost para entradas antigas).
export function entryRepairCost(entry) {
  const stored = Number(entry.repair_cost);
  if (stored && stored > 0) return stored;
  if (entry.repair_parts) {
    try {
      const parts = JSON.parse(entry.repair_parts);
      if (Array.isArray(parts)) {
        return parts.reduce((s, p) => s + (Number(p.unit_cost) || 0) * (Number(p.quantity) || 0), 0);
      }
    } catch { /* ignore */ }
  }
  return 0;
}

export function partLineCost(p) {
  return (Number(p.unit_cost) || 0) * (Number(p.quantity) || 0);
}