/**
 * KPI computation for all report types.
 * Each function takes raw data + filters and returns a structured report
 * object with sections (summary, kpis, tables, charts) that the UI renders
 * and the export modules serialize to PDF/Excel/Word/PPT.
 */
import { filterByCorridor, groupCount, computeMTTR, computeMTBF } from "./reportsFetch";
import { computeVariation } from "./reportsPeriods";
import { normalizeManufacturer } from "./sealConfig";

/** Count records that existed on or before a given date (for state-KPI variation) */
function countAsOf(records, date) {
  if (!date) return records.length;
  return records.filter((r) => {
    const d = r.created_date ? new Date(r.created_date) : null;
    return d && d <= date;
  }).length;
}

/** Sum a numeric field, treating null/undefined as 0 */
function sumField(records, field) {
  return records.reduce((s, r) => s + (Number(r[field]) || 0), 0);
}

/** Build a KPI item with variation */
function kpi(label, value, unit, prevValue, format) {
  const variation = prevValue !== undefined ? computeVariation(value, prevValue) : null;
  return { label, value, unit: unit || "", previous: prevValue, variation, format };
}

/** Generic corridor breakdown table */
function corridorBreakdown(data, field, corridors = ["Norte", "Centro", "Sul"]) {
  return corridors.map((c) => ({
    corridor: c,
    count: data.filter((r) => r[field || "corridor"] === c || r.corridor === c).length,
  }));
}

// ─── EXECUTIVE REPORT ────────────────────────────────────────────
export function computeExecutiveKPIs(data, filters) {
  const { corridor, currentStart, currentEnd, prevStart, prevEnd } = filters;
  const eq = filterByCorridor(data.equipment, corridor);
  const cabins = filterByCorridor(data.cabins, corridor);
  const wos = filterByCorridor(data.workOrders, corridor);
  const cwos = filterByCorridor(data.cabinWorkOrders, corridor);
  const parts = filterByCorridor(data.parts, corridor);
  const movements = filterByCorridor(data.partMovements, corridor);
  const purchases = filterByCorridor(data.purchaseRequests, corridor);

  // State KPIs
  const totalAssets = eq.length;
  const totalAssetsPrev = countAsOf(eq, prevEnd);
  const totalSeals = eq.length;
  const sealsAvailable = eq.filter((e) => ["disponivel", "normal"].includes(e.status)).length;
  const sealsUsed = eq.filter((e) => ["em_uso", "em_transito", "saida"].includes(e.status)).length;
  const sealsDamaged = eq.filter((e) => ["danificado", "danificados-totalidade"].includes(e.status)).length;
  const sealsLost = eq.filter((e) => ["perdido", "furtado"].includes(e.status)).length;
  const sealsInMaintenance = eq.filter((e) => ["sob-manutencao", "em_manutencao", "por-reparar"].includes(e.status)).length;

  const totalCabins = cabins.length;
  const cabinsOperational = cabins.filter((c) => c.status === "operacional").length;
  const cabinsInMaintenance = cabins.filter((c) => c.status === "em_manutencao").length;

  // Activity KPIs (period-based)
  const allWos = [...wos, ...cwos];
  const maintDone = allWos.filter((w) => {
    const d = w.completed_at ? new Date(w.completed_at) : null;
    return d && d >= currentStart && d <= currentEnd;
  }).length;
  const maintDonePrev = allWos.filter((w) => {
    const d = w.completed_at ? new Date(w.completed_at) : null;
    return d && d >= prevStart && d <= prevEnd;
  }).length;
  const maintPending = allWos.filter((w) => !["concluida", "cancelada"].includes(w.status)).length;
  const backlog = allWos.filter((w) => ["pendente", "aberta", "atrasada"].includes(w.status)).length;
  const completionRate = allWos.length > 0 ? (allWos.filter((w) => w.status === "concluida").length / allWos.length) * 100 : 0;
  const mttr = computeMTTR(allWos);

  // Costs
  const maintCost = sumField(allWos.filter((w) => {
    const d = w.completed_at ? new Date(w.completed_at) : null;
    return d && d >= currentStart && d <= currentEnd;
  }), "total_cost");
  const maintCostPrev = sumField(allWos.filter((w) => {
    const d = w.completed_at ? new Date(w.completed_at) : null;
    return d && d >= prevStart && d <= prevEnd;
  }), "total_cost");
  const partsCost = sumField(movements.filter((m) => {
    const d = m.date ? new Date(m.date) : null;
    return d && d >= currentStart && d <= currentEnd;
  }), "total_cost");
  const stockValue = sumField(parts, "current_stock") * 0 + sumField(parts, "cost"); // simplified
  const purchasesCount = purchases.filter((p) => {
    const d = p.alert_date ? new Date(p.alert_date) : null;
    return d && d >= currentStart && d <= currentEnd;
  }).length;

  // Availability: (total - in_maintenance) / total
  const availability = totalAssets > 0 ? ((totalAssets - sealsInMaintenance) / totalAssets) * 100 : 0;

  // Incidents (damaged + lost in period)
  const incidents = eq.filter((e) => {
    const d = e.created_date ? new Date(e.created_date) : null;
    return d && d >= currentStart && d <= currentEnd && ["danificado", "perdido", "furtado"].includes(e.status);
  }).length;

  // By corridor
  const byCorridor = ["Norte", "Centro", "Sul"].map((c) => ({
    corridor: c,
    seals: filterByCorridor(data.equipment, c).length,
    cabins: filterByCorridor(data.cabins, c).length,
    workOrders: filterByCorridor(data.workOrders, c).length + filterByCorridor(data.cabinWorkOrders, c).length,
    maintenance: filterByCorridor(data.workOrders, c).filter((w) => w.status === "em_execucao").length,
  }));

  // By technician
  const techMap = {};
  for (const w of allWos) {
    const name = w.technician_name || w.responsible_name || "N/A";
    if (!techMap[name]) techMap[name] = { name, total: 0, completed: 0 };
    techMap[name].total++;
    if (w.status === "concluida") techMap[name].completed++;
  }
  const byTechnician = Object.values(techMap).sort((a, b) => b.total - a.total).slice(0, 10);

  // Charts
  const sealsByStatus = [
    { name: "Disponíveis", value: sealsAvailable },
    { name: "Utilizados", value: sealsUsed },
    { name: "Danificados", value: sealsDamaged },
    { name: "Perdidos", value: sealsLost },
    { name: "Manutenção", value: sealsInMaintenance },
  ];
  const cabinsByStatus = [
    { name: "Operacionais", value: cabinsOperational },
    { name: "Manutenção", value: cabinsInMaintenance },
    { name: "Paradas", value: totalCabins - cabinsOperational - cabinsInMaintenance },
  ];

  return {
    reportType: "executive",
    sections: [
      {
        title: "Resumo Executivo",
        type: "summary",
        items: [
          kpi("Total de Activos", totalAssets, "", totalAssetsPrev),
          kpi("Total de Selos", totalSeals, "", totalAssetsPrev),
          kpi("Total de Cabines", totalCabins, ""),
          kpi("Disponibilidade", availability, "%"),
          kpi("Taxa de Conclusão", completionRate, "%"),
          kpi("MTTR", mttr, "h"),
          kpi("Backlog", backlog, ""),
          kpi("Incidentes (período)", incidents, ""),
        ],
      },
      {
        title: "Principais Indicadores",
        type: "kpis",
        items: [
          kpi("Selos Disponíveis", sealsAvailable, ""),
          kpi("Selos Utilizados", sealsUsed, ""),
          kpi("Selos Danificados", sealsDamaged, ""),
          kpi("Selos Perdidos", sealsLost, ""),
          kpi("Selos em Manutenção", sealsInMaintenance, ""),
          kpi("Cabines Operacionais", cabinsOperational, ""),
          kpi("Cabines em Manutenção", cabinsInMaintenance, ""),
          kpi("Manutenções Realizadas", maintDone, "", maintDonePrev),
          kpi("Manutenções Pendentes", maintPending, ""),
          kpi("Custos de Manutenção", maintCost, "MZN", maintCostPrev),
          kpi("Custos de Peças", partsCost, "MZN"),
          kpi("Compras (período)", purchasesCount, ""),
        ],
      },
      {
        title: "Distribuição de Selos por Estado",
        type: "chart",
        chartType: "pie",
        data: sealsByStatus,
      },
      {
        title: "Distribuição de Cabines por Estado",
        type: "chart",
        chartType: "pie",
        data: cabinsByStatus,
      },
      {
        title: "Indicadores por Corredor",
        type: "table",
        headers: ["Corredor", "Selos", "Cabines", "Ordens", "Em Execução"],
        rows: byCorridor.map((c) => [c.corridor, c.seals, c.cabins, c.workOrders, c.maintenance]),
      },
      {
        title: "Indicadores por Técnico (Top 10)",
        type: "table",
        headers: ["Técnico", "Total OM", "Concluídas"],
        rows: byTechnician.map((t) => [t.name, t.total, t.completed]),
      },
    ],
  };
}

// ─── SEALS REPORT ────────────────────────────────────────────────
export function computeSealsKPIs(data, filters) {
  const { corridor, currentStart, currentEnd, prevStart, prevEnd } = filters;
  const eq = filterByCorridor(data.equipment, corridor);
  const movements = filterByCorridor(data.sealMovements, corridor);

  const byManufacturer = {};
  for (const e of eq) {
    const mfr = normalizeManufacturer(e.supplier) || "(sem fabricante)";
    byManufacturer[mfr] = (byManufacturer[mfr] || 0) + 1;
  }
  const byType = groupCount(eq, "seal_type");
  const byCorridor = groupCount(eq, "corridor");
  const byLocation = groupCount(eq, "current_location");

  const available = eq.filter((e) => ["disponivel", "normal"].includes(e.status)).length;
  const used = eq.filter((e) => ["em_uso", "em_transito", "saida"].includes(e.status)).length;
  const damaged = eq.filter((e) => ["danificado", "danificados-totalidade"].includes(e.status)).length;
  const lost = eq.filter((e) => ["perdido", "furtado"].includes(e.status)).length;
  const inRepair = eq.filter((e) => ["por-reparar", "sob-manutencao", "em_manutencao"].includes(e.status)).length;
  const repaired = eq.filter((e) => e.status === "reparado").length;

  const entries = movements.filter((m) => m.movement_type === "entrada" && m.date && new Date(m.date) >= currentStart && new Date(m.date) <= currentEnd).length;
  const exits = movements.filter((m) => m.movement_type === "saida" && m.date && new Date(m.date) >= currentStart && new Date(m.date) <= currentEnd).length;
  const entriesPrev = movements.filter((m) => m.movement_type === "entrada" && m.date && new Date(m.date) >= prevStart && new Date(m.date) <= prevEnd).length;
  const exitsPrev = movements.filter((m) => m.movement_type === "saida" && m.date && new Date(m.date) >= prevStart && new Date(m.date) <= prevEnd).length;

  return {
    reportType: "seals",
    sections: [
      {
        title: "Resumo de Selos",
        type: "summary",
        items: [
          kpi("Total de Selos", eq.length, ""),
          kpi("Disponíveis", available, ""),
          kpi("Utilizados", used, ""),
          kpi("Danificados", damaged, ""),
          kpi("Perdidos", lost, ""),
          kpi("Em Reparação", inRepair, ""),
          kpi("Reparados", repaired, ""),
        ],
      },
      {
        title: "Movimentações do Período",
        type: "kpis",
        items: [
          kpi("Entradas", entries, "", entriesPrev),
          kpi("Saídas", exits, "", exitsPrev),
          kpi("Total de Movimentações", movements.length, ""),
        ],
      },
      {
        title: "Selos por Fabricante",
        type: "chart",
        chartType: "bar",
        data: Object.entries(byManufacturer).map(([name, value]) => ({ name, value })),
      },
      {
        title: "Selos por Tipo",
        type: "chart",
        chartType: "pie",
        data: Object.entries(byType).map(([name, value]) => ({ name, value })),
      },
      {
        title: "Selos por Corredor",
        type: "table",
        headers: ["Corredor", "Quantidade"],
        rows: Object.entries(byCorridor).map(([k, v]) => [k, v]),
      },
      {
        title: "Selos por Localização",
        type: "table",
        headers: ["Localização", "Quantidade"],
        rows: Object.entries(byLocation).slice(0, 15).map(([k, v]) => [k, v]),
      },
    ],
  };
}

// ─── CABINS REPORT ───────────────────────────────────────────────
export function computeCabinsKPIs(data, filters) {
  const { corridor, currentStart, currentEnd, prevStart, prevEnd } = filters;
  const cabins = filterByCorridor(data.cabins, corridor);
  const maintenance = filterByCorridor(data.cabinMaintenance, corridor);
  const wos = filterByCorridor(data.cabinWorkOrders, corridor);
  const inspections = filterByCorridor(data.cabinInspections, corridor);

  const operational = cabins.filter((c) => c.status === "operacional").length;
  const inMaintenance = cabins.filter((c) => c.status === "em_manutencao").length;
  const stopped = cabins.filter((c) => c.status === "inoperacional").length;
  const byCorridor = groupCount(cabins, "corridor");
  const byLocation = groupCount(cabins, "location");

  const maintDone = maintenance.filter((m) => m.status === "concluida" && m.scheduled_date && new Date(m.scheduled_date) >= currentStart && new Date(m.scheduled_date) <= currentEnd).length;
  const maintPending = maintenance.filter((m) => ["agendada", "em_execucao", "atrasada"].includes(m.status)).length;
  const preventive = maintenance.filter((m) => m.type === "preventiva").length;
  const corrective = maintenance.filter((m) => m.type === "correctiva").length;
  const mttr = computeMTTR(wos);
  const availability = cabins.length > 0 ? (operational / cabins.length) * 100 : 0;

  // Component failures
  const componentFailures = {};
  for (const c of data.cabinWorkOrders || []) {
    if (c.component_name) {
      componentFailures[c.component_name] = (componentFailures[c.component_name] || 0) + 1;
    }
  }

  return {
    reportType: "cabins",
    sections: [
      {
        title: "Resumo de Cabines",
        type: "summary",
        items: [
          kpi("Total de Cabines", cabins.length, ""),
          kpi("Operacionais", operational, ""),
          kpi("Em Manutenção", inMaintenance, ""),
          kpi("Paradas", stopped, ""),
          kpi("Disponibilidade", availability, "%"),
          kpi("MTTR", mttr, "h"),
        ],
      },
      {
        title: "Manutenções",
        type: "kpis",
        items: [
          kpi("Realizadas", maintDone, ""),
          kpi("Pendentes", maintPending, ""),
          kpi("Preventivas", preventive, ""),
          kpi("Corretivas", corrective, ""),
          kpi("Inspeções", inspections.length, ""),
        ],
      },
      {
        title: "Estado das Cabines",
        type: "chart",
        chartType: "pie",
        data: [
          { name: "Operacionais", value: operational },
          { name: "Em Manutenção", value: inMaintenance },
          { name: "Paradas", value: stopped },
        ],
      },
      {
        title: "Cabines por Corredor",
        type: "table",
        headers: ["Corredor", "Quantidade"],
        rows: Object.entries(byCorridor).map(([k, v]) => [k, v]),
      },
      {
        title: "Componentes com Maior Incidência de Falhas",
        type: "table",
        headers: ["Componente", "Falhas"],
        rows: Object.entries(componentFailures).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => [k, v]),
      },
    ],
  };
}

// ─── MAINTENANCE REPORT ──────────────────────────────────────────
export function computeMaintenanceKPIs(data, filters) {
  const { corridor, currentStart, currentEnd, prevStart, prevEnd } = filters;
  const wos = filterByCorridor(data.workOrders, corridor);
  const cwos = filterByCorridor(data.cabinWorkOrders, corridor);
  const all = [...wos, ...cwos];

  const open = all.filter((w) => ["pendente", "aberta", "atribuida", "em_diagnostico"].includes(w.status)).length;
  const completed = all.filter((w) => w.status === "concluida").length;
  const delayed = all.filter((w) => w.deadline && new Date(w.deadline) < new Date() && w.status !== "concluida").length;
  const backlog = all.filter((w) => ["pendente", "aberta", "atrasada"].includes(w.status)).length;
  const mttr = computeMTTR(all);
  const mtbf = computeMTBF(all);
  const completionRate = all.length > 0 ? (completed / all.length) * 100 : 0;
  const preventive = all.filter((w) => w.type === "preventiva").length;
  const corrective = all.filter((w) => w.type === "correctiva").length;
  const totalCost = sumField(all, "total_cost");

  const byCorridor = groupCount(all, "corridor");
  const byType = groupCount(all, "type");

  // Productivity by technician
  const techProd = {};
  for (const w of all) {
    const name = w.technician_name || w.responsible_name || "N/A";
    if (!techProd[name]) techProd[name] = { name, total: 0, completed: 0, avgTime: 0 };
    techProd[name].total++;
    if (w.status === "concluida") techProd[name].completed++;
  }

  return {
    reportType: "maintenance",
    sections: [
      {
        title: "Resumo de Manutenção",
        type: "summary",
        items: [
          kpi("Total de Ordens", all.length, ""),
          kpi("Abertas", open, ""),
          kpi("Concluídas", completed, ""),
          kpi("Atrasadas", delayed, ""),
          kpi("Backlog", backlog, ""),
          kpi("Taxa de Conclusão", completionRate, "%"),
          kpi("MTTR", mttr, "h"),
          kpi("MTBF", mtbf, "dias"),
        ],
      },
      {
        title: "Tipos de Manutenção",
        type: "kpis",
        items: [
          kpi("Preventivas", preventive, ""),
          kpi("Corretivas", corrective, ""),
          kpi("Custo Total", totalCost, "MZN"),
        ],
      },
      {
        title: "Distribuição por Tipo",
        type: "chart",
        chartType: "pie",
        data: Object.entries(byType).map(([name, value]) => ({ name, value })),
      },
      {
        title: "Ordens por Corredor",
        type: "table",
        headers: ["Corredor", "Quantidade"],
        rows: Object.entries(byCorridor).map(([k, v]) => [k, v]),
      },
      {
        title: "Produtividade por Técnico",
        type: "table",
        headers: ["Técnico", "Total", "Concluídas", "Taxa"],
        rows: Object.values(techProd).sort((a, b) => b.total - a.total).slice(0, 10).map((t) => [t.name, t.total, t.completed, t.total > 0 ? `${((t.completed / t.total) * 100).toFixed(0)}%` : "0%"]),
      },
    ],
  };
}

// ─── STOCK REPORT ───────────────────────────────────────────────
export function computeStockKPIs(data, filters) {
  const { corridor, currentStart, currentEnd, prevStart, prevEnd } = filters;
  const parts = filterByCorridor(data.parts, corridor);
  const movements = filterByCorridor(data.partMovements, corridor);

  const belowMin = parts.filter((p) => p.current_stock <= (p.min_stock || 0) && p.min_stock > 0).length;
  const critical = parts.filter((p) => p.criticality === "critica").length;
  const stockValue = parts.reduce((s, p) => s + (p.current_stock || 0) * (p.cost || 0), 0);
  const totalStock = sumField(parts, "current_stock");

  const entries = movements.filter((m) => m.movement_type === "entrada" && m.date && new Date(m.date) >= currentStart && new Date(m.date) <= currentEnd);
  const exits = movements.filter((m) => m.movement_type === "saida" && m.date && new Date(m.date) >= currentStart && new Date(m.date) <= currentEnd);
  const entriesPrev = movements.filter((m) => m.movement_type === "entrada" && m.date && new Date(m.date) >= prevStart && new Date(m.date) <= prevEnd).length;
  const exitsPrev = movements.filter((m) => m.movement_type === "saida" && m.date && new Date(m.date) >= prevStart && new Date(m.date) <= prevEnd).length;

  const entryValue = sumField(entries, "total_cost");
  const exitValue = sumField(exits, "total_cost");

  // Most consumed parts
  const consumption = {};
  for (const m of exits) {
    const name = m.part_name || "N/A";
    consumption[name] = (consumption[name] || 0) + (m.quantity || 0);
  }

  // Parts without movement
  const movedIds = new Set(movements.map((m) => m.part_id));
  const withoutMovement = parts.filter((p) => !movedIds.has(p.id)).length;

  return {
    reportType: "stock",
    sections: [
      {
        title: "Resumo de Stock",
        type: "summary",
        items: [
          kpi("Total de Itens", parts.length, ""),
          kpi("Stock Total", totalStock, "un"),
          kpi("Valor do Stock", stockValue, "MZN"),
          kpi("Itens Abaixo do Mínimo", belowMin, ""),
          kpi("Itens Críticos", critical, ""),
          kpi("Sem Movimentação", withoutMovement, ""),
        ],
      },
      {
        title: "Movimentações do Período",
        type: "kpis",
        items: [
          kpi("Entradas", entries.length, "", entriesPrev),
          kpi("Saídas", exits.length, "", exitsPrev),
          kpi("Valor de Entradas", entryValue, "MZN"),
          kpi("Valor de Saídas", exitValue, "MZN"),
        ],
      },
      {
        title: "Peças Mais Consumidas",
        type: "table",
        headers: ["Peça", "Quantidade Consumida"],
        rows: Object.entries(consumption).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, v]),
      },
      {
        title: "Itens Abaixo do Stock Mínimo",
        type: "table",
        headers: ["Código", "Nome", "Stock Actual", "Mínimo", "Corredor"],
        rows: parts.filter((p) => p.current_stock <= (p.min_stock || 0) && p.min_stock > 0).slice(0, 20).map((p) => [p.code || "", p.name || "", p.current_stock || 0, p.min_stock || 0, p.corridor || ""]),
      },
    ],
  };
}

// ─── ASSETS REPORT ──────────────────────────────────────────────
export function computeAssetsKPIs(data, filters) {
  const { corridor } = filters;
  const eq = filterByCorridor(data.equipment, corridor);

  const byType = groupCount(eq, "seal_type");
  const byCorridor = groupCount(eq, "corridor");
  const byLocation = groupCount(eq, "current_location");
  const byStatus = groupCount(eq, "status");

  const operational = eq.filter((e) => ["disponivel", "normal", "em_uso"].includes(e.status)).length;
  const inoperational = eq.filter((e) => ["danificado", "danificados-totalidade", "inutilizado", "destruido"].includes(e.status)).length;
  const inMaintenance = eq.filter((e) => ["sob-manutencao", "em_manutencao", "por-reparar"].includes(e.status)).length;

  return {
    reportType: "assets",
    sections: [
      {
        title: "Resumo de Activos",
        type: "summary",
        items: [
          kpi("Total de Activos", eq.length, ""),
          kpi("Operacionais", operational, ""),
          kpi("Inoperacionais", inoperational, ""),
          kpi("Em Manutenção", inMaintenance, ""),
          kpi("Disponibilidade", eq.length > 0 ? (operational / eq.length) * 100 : 0, "%"),
        ],
      },
      {
        title: "Distribuição por Tipo",
        type: "chart",
        chartType: "pie",
        data: Object.entries(byType).map(([name, value]) => ({ name, value })),
      },
      {
        title: "Distribuição por Estado",
        type: "chart",
        chartType: "bar",
        data: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      },
      {
        title: "Activos por Corredor",
        type: "table",
        headers: ["Corredor", "Quantidade"],
        rows: Object.entries(byCorridor).map(([k, v]) => [k, v]),
      },
      {
        title: "Activos por Localização",
        type: "table",
        headers: ["Localização", "Quantidade"],
        rows: Object.entries(byLocation).slice(0, 15).map(([k, v]) => [k, v]),
      },
    ],
  };
}

// ─── AUDIT REPORT ────────────────────────────────────────────────
export function computeAuditKPIs(data, filters) {
  const { currentStart, currentEnd, prevStart, prevEnd } = filters;
  const activity = data.userActivity || [];
  const logs = data.auditLogs || [];

  const activeUsers = activity.filter((u) => u.is_online).length;
  const inactiveUsers = activity.filter((u) => !u.is_online).length;
  const logins = logs.filter((l) => l.action === "login" && l.created_date && new Date(l.created_date) >= currentStart && new Date(l.created_date) <= currentEnd).length;
  const loginsPrev = logs.filter((l) => l.action === "login" && l.created_date && new Date(l.created_date) >= prevStart && new Date(l.created_date) <= prevEnd).length;

  const operations = groupCount(logs, "action");
  const byUser = groupCount(logs, "user_name");

  const unauthorized = logs.filter((l) => l.action === "access_denied" || l.action === "login_failed").length;
  const created = logs.filter((l) => l.action === "create").length;
  const modified = logs.filter((l) => l.action === "update").length;
  const deleted = logs.filter((l) => l.action === "delete").length;

  return {
    reportType: "audit",
    sections: [
      {
        title: "Resumo de Utilizadores",
        type: "summary",
        items: [
          kpi("Utilizadores Activos", activeUsers, ""),
          kpi("Utilizadores Inactivos", inactiveUsers, ""),
          kpi("Logins (período)", logins, "", loginsPrev),
          kpi("Acessos Negados", unauthorized, ""),
        ],
      },
      {
        title: "Operações Registadas",
        type: "kpis",
        items: [
          kpi("Registos Criados", created, ""),
          kpi("Registos Modificados", modified, ""),
          kpi("Registos Eliminados", deleted, ""),
        ],
      },
      {
        title: "Actividade por Utilizador",
        type: "table",
        headers: ["Utilizador", "Operações"],
        rows: Object.entries(byUser).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [k, v]),
      },
      {
        title: "Operações por Tipo",
        type: "table",
        headers: ["Operação", "Quantidade"],
        rows: Object.entries(operations).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v]),
      },
    ],
  };
}

// ─── METHODOLOGY ────────────────────────────────────────────────
export const METHODOLOGY = {
  title: "Metodologia e Definição dos Indicadores",
  items: [
    { indicator: "MTTR (Mean Time To Repair)", definition: "Tempo médio decorrido entre a abertura e a conclusão de uma ordem de trabalho. Calculado em horas a partir dos campos started_at e completed_at." },
    { indicator: "MTBF (Mean Time Between Failures)", definition: "Tempo médio entre falhas consecutivas de equipamentos. Calculado em dias a partir da diferença entre datas de criação de ordens correctivas consecutivas." },
    { indicator: "Disponibilidade", definition: "Percentagem de activos operacionais em relação ao total. Fórmula: (Total - Em Manutenção) / Total × 100." },
    { indicator: "Taxa de Conclusão", definition: "Percentagem de ordens de trabalho concluídas em relação ao total de ordens. Fórmula: Concluídas / Total × 100." },
    { indicator: "Backlog", definition: "Número de ordens de trabalho pendentes ou atrasadas que ainda não foram iniciadas ou concluídas." },
    { indicator: "Valor do Stock", definition: "Soma do produto do stock actual pelo custo unitário de cada item: Σ(current_stock × cost)." },
    { indicator: "Variação Percentual", definition: "Diferença percentual entre o período actual e o período anterior equivalente. Fórmula: (Actual - Anterior) / Anterior × 100." },
  ],
};

/** Dispatch table for report type → computation function */
export const REPORT_COMPUTERS = {
  executive: computeExecutiveKPIs,
  seals: computeSealsKPIs,
  cabins: computeCabinsKPIs,
  maintenance: computeMaintenanceKPIs,
  stock: computeStockKPIs,
  assets: computeAssetsKPIs,
  audit: computeAuditKPIs,
};

export const REPORT_TYPES = [
  { value: "executive", label: "Relatório Executivo", description: "Visão consolidada para o Conselho de Administração", icon: "Crown" },
  { value: "seals", label: "Gestão de Selos", description: "Estatísticas completas de selos e movimentações", icon: "Database" },
  { value: "cabins", label: "Gestão de Cabines", description: "Disponibilidade, manutenções e componentes", icon: "Building2" },
  { value: "maintenance", label: "Manutenção", description: "Ordens de trabalho, MTTR, MTBF e produtividade", icon: "Wrench" },
  { value: "stock", label: "Stock e Peças", description: "Inventário, consumo, custos e reposição", icon: "Package" },
  { value: "assets", label: "Gestão de Activos", description: "Estado, distribuição e disponibilidade", icon: "HardDrive" },
  { value: "audit", label: "Utilizadores e Auditoria", description: "Actividade, logins e operações (admin)", icon: "ShieldCheck" },
];