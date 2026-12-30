/**
 * Motor de estatísticas percentuais e comparações.
 * Funções puras reutilizáveis por qualquer módulo de relatório.
 */

/** Calcula a percentagem de parte sobre total (0 se total é 0). */
export function pct(part, total) {
  if (!total || total === 0) return 0;
  return (part / total) * 100;
}

/** Distribuição de um campo: [{label, count, percentage}] ordenado por count desc. */
export function distribution(records, field, labelMap) {
  const total = records.length;
  const map = {};
  for (const r of records) {
    const raw = r[field] || "N/A";
    const label = labelMap ? (labelMap[raw] || raw) : raw;
    map[label] = (map[label] || 0) + 1;
  }
  return Object.entries(map)
    .map(([label, count]) => ({ label, count, percentage: pct(count, total) }))
    .sort((a, b) => b.count - a.count);
}

/** Taxa: (numerator / denominator) * 100. Retorna {value, formatted}. */
export function rate(numerator, denominator) {
  const value = pct(numerator, denominator);
  return { value, formatted: `${value.toFixed(1)}%` };
}

/** Série temporal de contagens por período (dia/mês) baseado num campo de data. */
export function trend(records, dateField, granularity = "day") {
  const map = {};
  for (const r of records) {
    const d = r[dateField] ? new Date(r[dateField]) : null;
    if (!d || isNaN(d)) continue;
    let key;
    if (granularity === "month") {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    } else {
      key = d.toISOString().split("T")[0];
    }
    map[key] = (map[key] || 0) + 1;
  }
  return Object.entries(map)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, value]) => ({ name, value }));
}

/** Comparação entre período actual e anterior para uma lista de indicadores. */
export function comparePeriods(items) {
  // items: [{label, current, previous, unit}]
  return items.map((it) => {
    const diff = (it.current || 0) - (it.previous || 0);
    const variation = it.previous === 0
      ? (it.current === 0 ? 0 : 100)
      : (diff / it.previous) * 100;
    return {
      label: it.label,
      current: it.current,
      previous: it.previous,
      unit: it.unit || "",
      diff,
      pct: variation,
      trend: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
    };
  });
}

/** Constrói um item de distribuição percentual a partir de contagens. */
export function distItem(label, count, total) {
  return { label, count, percentage: pct(count, total) };
}

/** Calcula a taxa de conclusão: concluídas / total * 100. */
export function completionRate(completed, total) {
  return rate(completed, total);
}