// Motor de fiabilidade e avaliação de vida útil dos selos SIGMA-MECTS.
// Cálculos puros a partir do histórico de intervenções (SealMaintenanceEntry).

export const RECOMMENDATION = {
  APTO: {
    key: "APTO",
    label: "APTO PARA OPERAÇÃO",
    tone: "green",
    description:
      "Equipamento funcional e sem evidências relevantes de degradação.",
  },
  MONITOR: {
    key: "MONITOR",
    label: "APTO SOB MONITORIZAÇÃO",
    tone: "amber",
    description:
      "Equipamento funcional, mas com histórico de avarias que exige acompanhamento.",
  },
  MANUTENCAO: {
    key: "MANUTENCAO",
    label: "RECOMENDADO PARA MANUTENÇÃO",
    tone: "orange",
    description:
      "Apresenta falhas ou reincidências que justificam intervenção.",
  },
  CRITICO: {
    key: "CRITICO",
    label: "DESEMPENHO CRÍTICO",
    tone: "red",
    description:
      "Avarias recorrentes, indisponibilidade elevada ou baixa eficácia de reparação.",
  },
  RETIRADA: {
    key: "RETIRADA",
    label: "RECOMENDADO PARA RETIRADA",
    tone: "darkred",
    description:
      "O histórico técnico e económico indica que a continuidade da utilização pode não ser viável.",
  },
};

const DAY_MS = 86400000;

function daysBetween(a, b) {
  if (!a || !b) return null;
  const da = new Date(a).getTime();
  const db = new Date(b).getTime();
  if (Number.isNaN(da) || Number.isNaN(db)) return null;
  return Math.max(0, Math.round((db - da) / DAY_MS));
}

function monthKey(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function parseParts(entry) {
  if (!entry.repair_parts) return [];
  try {
    const v = JSON.parse(entry.repair_parts);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Marca reincidente: mesma damage_type em <=90 dias numa entrada anterior.
function tagRecurrent(entries) {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.entry_date || 0) - new Date(b.entry_date || 0)
  );
  return sorted.map((e, idx) => {
    if (!e.damage_type) return { ...e, is_recurrent: false };
    for (let i = 0; i < idx; i++) {
      const prev = sorted[i];
      if (prev.damage_type === e.damage_type) {
        const gap = daysBetween(prev.entry_date, e.entry_date);
        if (gap !== null && gap <= 90) {
          return { ...e, is_recurrent: true };
        }
      }
    }
    return { ...e, is_recurrent: false };
  });
}

export function computeReliability(entriesRaw, equipment) {
  const entries = tagRecurrent(entriesRaw || []);
  const concluded = entries.filter((e) => e.status === "concluida" && e.exit_date);
  const totalEntries = entries.length;
  const totalFaults = entries.filter((e) => !!e.damage_type).length;
  const recurrentFaults = entries.filter((e) => e.is_recurrent).length;

  // MTBF: tempo médio entre falhas (entre entradas consecutivas).
  const sortedByEntry = [...entries].sort(
    (a, b) => new Date(a.entry_date || 0) - new Date(b.entry_date || 0)
  );
  const gaps = [];
  for (let i = 1; i < sortedByEntry.length; i++) {
    const g = daysBetween(sortedByEntry[i - 1].entry_date, sortedByEntry[i].entry_date);
    if (g !== null) gaps.push(g);
  }
  const mtbf = gaps.length
    ? Math.round((gaps.reduce((s, v) => s + v, 0) / gaps.length) * 10) / 10
    : null;

  // MTTR: tempo médio de reparação (entry → exit das concluídas).
  const mttrGaps = concluded
    .map((e) => daysBetween(e.entry_date, e.exit_date))
    .filter((v) => v !== null);
  const mttr = mttrGaps.length
    ? Math.round((mttrGaps.reduce((s, v) => s + v, 0) / mttrGaps.length) * 10) / 10
    : null;

  // Indisponibilidade total.
  const downDays = concluded.reduce((s, e) => s + (e.downtime_days || 0), 0);
  const openDowntime = entries
    .filter((e) => e.status !== "concluida" && e.status !== "cancelada")
    .reduce((s, e) => {
      const d = daysBetween(e.entry_date, new Date().toISOString());
      return s + (d || 0);
    }, 0);
  const totalDowntimeDays = downDays + openDowntime;

  const accumulatedCost = entries.reduce((s, e) => s + (e.repair_cost || 0), 0);

  const successfulRepairs = concluded.filter(
    (e) => e.repair_success === true || e.test_result === "passou"
  ).length;
  const successRate = concluded.length
    ? Math.round((successfulRepairs / concluded.length) * 100)
    : null;

  const avgInterval = mtbf; // intervalo médio entre intervenções = MTBF.

  // Por mês: entradas e avarias.
  const byMonth = {};
  entries.forEach((e) => {
    const k = monthKey(e.entry_date);
    if (!byMonth[k]) byMonth[k] = { month: k, entries: 0, faults: 0 };
    byMonth[k].entries += 1;
    if (e.damage_type) byMonth[k].faults += 1;
  });
  const monthly = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));

  // Por tipo de avaria.
  const byDamage = {};
  entries.forEach((e) => {
    if (!e.damage_type) return;
    byDamage[e.damage_type] = (byDamage[e.damage_type] || 0) + 1;
  });

  const lastEntry = sortedByEntry[sortedByEntry.length - 1] || null;
  const lastIntervention = concluded[concluded.length - 1] || null;

  return {
    entries,
    totalEntries,
    totalFaults,
    recurrentFaults,
    mtbf,
    mttr,
    totalDowntimeDays,
    accumulatedCost,
    successRate,
    avgInterval,
    monthly,
    byDamage,
    lastEntry,
    lastIntervention,
    concludedCount: concluded.length,
    openCount: entries.filter((e) => e.status !== "concluida" && e.status !== "cancelada").length,
  };
}

// Motor de avaliação da vida útil.
export function assessSeal(stats, equipment) {
  const reasons = [];
  let score = 100; // começa apto, desconta por sinais de degradação.

  const {
    totalEntries = 0,
    recurrentFaults = 0,
    mtbf,
    mttr,
    totalDowntimeDays = 0,
    accumulatedCost = 0,
    successRate,
  } = stats;

  // Frequência de avarias.
  if (totalEntries >= 3) {
    score -= 15;
    reasons.push(`${totalEntries} entradas na manutenção registadas.`);
  } else if (totalEntries >= 1) {
    score -= 5;
  }

  // Reincidência.
  if (recurrentFaults >= 2) {
    score -= 20;
    reasons.push(`${recurrentFaults} avarias reincidentes (mesma categoria em <=90 dias).`);
  } else if (recurrentFaults === 1) {
    score -= 10;
    reasons.push("1 avaria reincidente.");
  }

  // MTBF baixo.
  if (mtbf !== null && mtbf < 30 && totalEntries >= 2) {
    score -= 20;
    reasons.push(`MTBF baixo (${mtbf} dias entre falhas).`);
  } else if (mtbf !== null && mtbf < 60 && totalEntries >= 2) {
    score -= 10;
    reasons.push(`MTBF moderado (${mtbf} dias).`);
  }

  // MTTR elevado.
  if (mttr !== null && mttr > 15) {
    score -= 10;
    reasons.push(`MTTR elevado (${mttr} dias de reparação).`);
  }

  // Indisponibilidade.
  if (totalDowntimeDays > 60) {
    score -= 15;
    reasons.push(`${totalDowntimeDays} dias de indisponibilidade acumulada.`);
  } else if (totalDowntimeDays > 20) {
    score -= 8;
    reasons.push(`${totalDowntimeDays} dias de indisponibilidade.`);
  }

  // Eficácia de reparação.
  if (successRate !== null && successRate < 60) {
    score -= 20;
    reasons.push(`Taxa de reparações bem-sucedidas baixa (${successRate}%).`);
  } else if (successRate !== null && successRate < 80) {
    score -= 10;
    reasons.push(`Taxa de reparações bem-sucedidas moderada (${successRate}%).`);
  }

  // Custo acumulado.
  if (accumulatedCost > 50000) {
    score -= 15;
    reasons.push(`Custo acumulado elevado (${accumulatedCost.toFixed(0)} MZN).`);
  } else if (accumulatedCost > 20000) {
    score -= 8;
    reasons.push(`Custo acumulado moderado (${accumulatedCost.toFixed(0)} MZN).`);
  }

  score = Math.max(0, Math.min(100, score));

  let recommendation = RECOMMENDATION.APTO;
  if (score < 35) recommendation = RECOMMENDATION.RETIRADA;
  else if (score < 50) recommendation = RECOMMENDATION.CRITICO;
  else if (score < 65) recommendation = RECOMMENDATION.MANUTENCAO;
  else if (score < 80) recommendation = RECOMMENDATION.MONITOR;

  // Nível de confiança: quanto mais histórico, maior a confiança.
  let confidence = "baixo";
  if (totalEntries >= 5) confidence = "elevado";
  else if (totalEntries >= 2) confidence = "médio";

  if (reasons.length === 0) {
    reasons.push("Sem histórico de avarias relevantes.");
  }

  return {
    score,
    recommendation,
    confidence,
    reasons,
    needsApproval: recommendation.key === "RETIRADA" || recommendation.key === "CRITICO",
  };
}

// Ranking comparativo NUCTECH vs JOINTECH e por selo.
export function buildRanking(equipmentList, entriesBySeal) {
  const rows = equipmentList.map((eq) => {
    const entries = entriesBySeal[eq.id] || [];
    const stats = computeReliability(entries, eq);
    const assessment = assessSeal(stats, eq);
    return {
      id: eq.id,
      equipment_number: eq.equipment_number,
      seal_type: eq.seal_type,
      supplier: eq.supplier,
      corridor: eq.corridor,
      totalEntries: stats.totalEntries,
      recurrentFaults: stats.recurrentFaults,
      mtbf: stats.mtbf,
      mttr: stats.mttr,
      totalDowntimeDays: stats.totalDowntimeDays,
      accumulatedCost: stats.accumulatedCost,
      successRate: stats.successRate,
      score: assessment.score,
      recommendation: assessment.recommendation.label,
    };
  });
  rows.sort((a, b) => a.score - b.score); // pior desempenho primeiro
  return rows;
}

export function compareByManufacturer(rows) {
  const groups = { NUCTECH: [], JOINTECH: [] };
  rows.forEach((r) => {
    if (groups[r.supplier]) groups[r.supplier].push(r);
  });
  const summarize = (list) => {
    if (!list.length) return null;
    const avg = (arr) =>
      arr.length ? arr.reduce((s, v) => s + (v || 0), 0) / arr.length : 0;
    return {
      count: list.length,
      avgEntries: avg(list.map((r) => r.totalEntries)).toFixed(1),
      avgScore: avg(list.map((r) => r.score)).toFixed(0),
      avgDowntime: avg(list.map((r) => r.totalDowntimeDays)).toFixed(1),
      avgCost: avg(list.map((r) => r.accumulatedCost)).toFixed(0),
      recurrent: list.reduce((s, r) => s + r.recurrentFaults, 0),
    };
  };
  return {
    NUCTECH: summarize(groups.NUCTECH),
    JOINTECH: summarize(groups.JOINTECH),
  };
}

export function totalRepairCost(entry) {
  // repair_cost é calculado server-side = soma de (unit_cost × qty) das peças.
  // Para entradas antigas sem repair_cost, recorre ao snapshot de repair_parts.
  const stored = Number(entry.repair_cost);
  if (stored && stored > 0) return stored;
  const parts = parseParts(entry);
  return parts.reduce(
    (s, p) => s + (Number(p.unit_cost) || 0) * (Number(p.quantity) || 0),
    0
  );
}