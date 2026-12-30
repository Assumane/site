/**
 * Enriquecedor central de relatórios — camada única de cálculo.
 * Recebe um reportData base (de reportsKpis.js) e acrescenta automaticamente:
 *  0. Resumo Executivo (totais: registos, concluídos, pendentes, atrasados, críticos)
 *  1. Percentagens nos KPIs (valor + % do total)
 *  2. Distribuição Percentual (estatísticas percentuais obrigatórias)
 *  3. Estatísticas Comparativas (variações entre períodos)
 *  4. Evolução Temporal (gráfico de linha, 12 meses)
 *  5. Rankings (top sites, equipamentos, técnicos)
 *  6. Gráfico de Variação Percentual (comparação visual)
 *  7. Principais Destaques e Conclusões (análise automática)
 *  8. Verificação de dados insuficientes
 *
 * Todos os formatos de exportação (PDF, Excel, Word, PPT, CSV) consomem
 * este mesmo reportData — garantindo consistência total dos números.
 */
import { generateInsights } from "./insights";
import { pct } from "./stats";

export function enhanceReport(baseReport, rawData, filters = {}) {
  const sections = [...(baseReport.sections || [])];
  const enhanced = { ...baseReport, sections };

  // ── Filtra itens com valor 0 dos gráficos (só dados reais) ──
  for (const s of sections) {
    if (s.type === "chart" && Array.isArray(s.data)) {
      s.data = s.data.filter((d) => Number(d.value) > 0);
    }
  }

  // ── 0. Resumo Executivo ──
  enhanced.executiveSummary = buildExecutiveSummary(enhanced, rawData, filters);

  // ── 1. Percentagens nos KPIs ──
  addKpiPercentages(sections);

  // ── 2. Distribuição Percentual ──
  const summarySection = sections.find((s) => s.type === "summary");
  if (summarySection && summarySection.items) {
    const totalItem = summarySection.items.find(
      (i) => /total/i.test(i.label) && typeof i.value === "number" && !i.unit
    );
    const total = totalItem?.value || 0;
    const distItems = summarySection.items
      .filter((i) => i !== totalItem && typeof i.value === "number" && !i.unit && i.value >= 0 && i.value <= total)
      .map((i) => ({
        label: i.label,
        count: i.value,
        percentage: pct(i.value, total),
      }))
      .filter((i) => i.count > 0);

    if (distItems.length >= 2 && total > 0) {
      const idx = sections.indexOf(summarySection) + 1;
      sections.splice(idx, 0, {
        title: "Distribuição Percentual",
        type: "percentual",
        total,
        items: distItems.sort((a, b) => b.count - a.count),
      });
    }
  }

  // ── 3. Estatísticas Comparativas ──
  const comparisonItems = [];
  for (const s of sections) {
    if (s.type !== "summary" && s.type !== "kpis") continue;
    for (const item of s.items || []) {
      if (item.variation && item.previous !== undefined && item.previous !== null) {
        comparisonItems.push({
          label: item.label,
          current: item.value,
          previous: item.previous,
          unit: item.unit || "",
          diff: item.variation.diff,
          pct: item.variation.pct,
          trend: item.variation.diff > 0 ? "up" : item.variation.diff < 0 ? "down" : "flat",
        });
      }
    }
  }
  if (comparisonItems.length > 0) {
    sections.push({
      title: "Estatísticas Comparativas",
      type: "comparison",
      currentLabel: filters.currentLabel || "Período Actual",
      previousLabel: "Período Anterior",
      items: comparisonItems,
    });
  }

  // ── 4. Evolução Temporal (gráfico de linha) ──
  const trendData = buildTrendData(rawData, filters);
  if (trendData.length >= 2) {
    sections.push({
      title: "Evolução Temporal",
      type: "chart",
      chartType: "line",
      data: trendData,
      subtitle: "Evolução mensal de ocorrências (apenas meses com registos)",
    });
  }

  // ── 5. Rankings ──
  addRankings(sections, rawData, filters);

  // ── 6. Gráfico de Variação Percentual ──
  addComparisonChart(sections, filters);

  // ── 7. Principais Destaques e Conclusões ──
  const insights = generateInsights(enhanced, rawData, filters);
  if (insights.length > 0) {
    sections.push({
      title: "Principais Destaques e Conclusões",
      type: "insights",
      items: insights,
    });
  }

  // ── 8. Verificação de dados insuficientes ──
  enhanced.isEmpty = checkEmpty(sections);

  return enhanced;
}

/** Constrói o resumo executivo com totais operacionais. */
function buildExecutiveSummary(reportData, rawData, filters) {
  const summarySection = reportData.sections.find((s) => s.type === "summary");
  const items = summarySection?.items || [];

  const findItem = (pattern) => items.find((i) => pattern.test(i.label));

  const totalItem = findItem(/total/i);
  const completedItem = findItem(/conclu|reparad|operacion|disponiv/i);
  const pendingItem = findItem(/pendente|aberta|backlog|aguard/i);
  const delayedItem = findItem(/atras/i);
  const criticalItem = findItem(/critic|danif|perd|furt/i);

  return {
    totalRecords: totalItem?.value ?? 0,
    totalCompleted: completedItem?.value ?? 0,
    totalPending: pendingItem?.value ?? 0,
    totalDelayed: delayedItem?.value ?? 0,
    totalCritical: criticalItem?.value ?? 0,
  };
}

/** Adiciona percentagem a cada KPI em relação ao total da secção. */
function addKpiPercentages(sections) {
  for (const section of sections) {
    if (section.type !== "summary" && section.type !== "kpis") continue;
    const totalItem = section.items?.find(
      (i) => /total/i.test(i.label) && typeof i.value === "number" && !i.unit
    );
    const total = totalItem?.value || 0;
    for (const item of section.items || []) {
      if (item === totalItem) continue;
      if (
        typeof item.value === "number" &&
        !item.unit &&
        total > 0 &&
        item.value >= 0 &&
        item.value <= total
      ) {
        item.percentage = pct(item.value, total);
      }
    }
  }
}

/** Adiciona secções de ranking (top sites, equipamentos, técnicos). */
function addRankings(sections, rawData, filters) {
  if (!rawData) return;
  const corridor = filters.corridor && filters.corridor !== "all" ? filters.corridor : null;

  // Ranking por Site/Terminal
  if (rawData.cabins && rawData.cabins.length > 0) {
    const siteMap = {};
    for (const c of rawData.cabins) {
      if (corridor && c.corridor !== corridor) continue;
      const site = c.terminal || c.location || "N/A";
      siteMap[site] = (siteMap[site] || 0) + 1;
    }
    const siteData = Object.entries(siteMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    if (siteData.length > 0 && siteData[0].value > 0) {
      sections.push({
        title: "Ranking por Site/Terminal",
        type: "chart",
        chartType: "bar",
        data: siteData,
        subtitle: "Top 10 sites por número de cabines",
      });
    }
  }

  // Ranking de Equipamentos com mais ocorrências
  const allWos = [...(rawData.workOrders || []), ...(rawData.cabinWorkOrders || [])];
  if (allWos.length > 0) {
    const eqMap = {};
    for (const w of allWos) {
      if (corridor && w.corridor !== corridor) continue;
      const name = w.equipment_name || w.cabin_name || w.title;
      if (!name) continue;
      eqMap[name] = (eqMap[name] || 0) + 1;
    }
    const eqData = Object.entries(eqMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    if (eqData.length > 0 && eqData[0].value > 0) {
      sections.push({
        title: "Ranking de Equipamentos com Mais Ocorrências",
        type: "chart",
        chartType: "bar",
        data: eqData,
        subtitle: "Top 10 equipamentos por número de ordens de trabalho",
      });
    }

    // Ranking de Técnicos
    const techMap = {};
    for (const w of allWos) {
      if (corridor && w.corridor !== corridor) continue;
      const name = w.technician_name || w.responsible_name || "N/A";
      techMap[name] = (techMap[name] || 0) + 1;
    }
    const techData = Object.entries(techMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    if (techData.length > 0 && techData[0].value > 0) {
      sections.push({
        title: "Ranking de Técnicos por Volume",
        type: "chart",
        chartType: "bar",
        data: techData,
        subtitle: "Top 10 técnicos por número de ordens de trabalho",
      });
    }
  }
}

/** Adiciona um gráfico de barras com a variação percentual por indicador. */
function addComparisonChart(sections, filters) {
  const comparisonSection = sections.find((s) => s.type === "comparison");
  if (!comparisonSection || comparisonSection.items.length === 0) return;

  const topItems = comparisonSection.items
    .filter((i) => i.previous > 0 || i.current > 0)
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
    .slice(0, 8);

  if (topItems.length === 0) return;

  const chartData = topItems.map((i) => ({
    name: i.label.substring(0, 20),
    value: Math.round(i.pct * 10) / 10,
  }));

  sections.push({
    title: "Variação Percentual por Indicador",
    type: "chart",
    chartType: "bar",
    data: chartData,
    subtitle: `Variação real (%) — ${filters.currentLabel || "Período Actual"} vs Período Anterior`,
  });
}

/** Verifica se existem dados suficientes para gerar o relatório. */
function checkEmpty(sections) {
  const hasData = sections.some((s) => {
    if (s.type === "summary" || s.type === "kpis") {
      return s.items?.some((i) => i.value > 0);
    }
    if (s.type === "table") return s.rows?.length > 0;
    if (s.type === "chart") return s.data?.some((d) => d.value > 0);
    if (s.type === "percentual") return s.items?.some((i) => i.count > 0);
    if (s.type === "comparison") return s.items?.some((i) => i.current > 0 || i.previous > 0);
    if (s.type === "insights") return s.items?.length > 0;
    return false;
  });
  return !hasData;
}

/** Constrói dados de tendência temporal (mensal) apenas com meses que têm registos reais. */
function buildTrendData(rawData, filters) {
  if (!rawData) return [];
  const corridor = filters.corridor && filters.corridor !== "all" ? filters.corridor : null;

  const records = [];
  for (const w of rawData.workOrders || []) {
    if (corridor && w.corridor !== corridor) continue;
    if (w.created_date) records.push({ date: w.created_date });
  }
  for (const w of rawData.cabinWorkOrders || []) {
    if (corridor && w.corridor !== corridor) continue;
    if (w.opened_at) records.push({ date: w.opened_at });
    else if (w.created_date) records.push({ date: w.created_date });
  }
  for (const m of rawData.sealMovements || []) {
    if (corridor && m.corridor !== corridor) continue;
    if (m.date) records.push({ date: m.date });
  }

  if (records.length === 0) return [];

  // Conta ocorrências reais por mês (sem preencher meses vazios com zeros)
  const monthMap = {};
  for (const r of records) {
    const d = new Date(r.date);
    if (isNaN(d)) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthMap[key] = (monthMap[key] || 0) + 1;
  }

  const monthLabels = {
    0: "Jan", 1: "Fev", 2: "Mar", 3: "Abr", 4: "Mai", 5: "Jun",
    6: "Jul", 7: "Ago", 8: "Set", 9: "Out", 10: "Nov", 11: "Dez",
  };

  // Retorna apenas meses com registos reais (sem zeros fictícios)
  return Object.entries(monthMap)
    .filter(([, value]) => value > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, value]) => {
      const [, m] = key.split("-");
      return { name: `${monthLabels[parseInt(m) - 1]}`, value };
    });
}