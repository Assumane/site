/**
 * Excel export for reports — multi-sheet executive workbook:
 * Resumo Executivo, KPIs, Gráficos, Estatísticas Comparativas,
 * Distribuição, Principais Destaques, Dados Detalhados, Metodologia.
 */
import * as XLSX from "xlsx";
import { METHODOLOGY } from "./reportsKpis";

const SIGMA_SIGNATURE = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";

export function exportReportExcel(reportData, meta) {
  const wb = XLSX.utils.book_new();

  // ─── Sheet 1: Resumo Executivo ───
  const summaryRows = [
    ["SIGMA-MECTS, SA"],
    ["Sistema Integrado de Gestão e Manutenção"],
    [],
    ["Relatório:", meta.reportTitle || ""],
    ["Período:", meta.periodLabel || ""],
    ["Intervalo:", meta.periodRange || ""],
    ["Site / Região:", meta?.filters?.corridor && meta.filters.corridor !== "all" ? `Corredor ${meta.filters.corridor}` : "Todos os Corredores / Geral"],
    ["Data de geração:", meta.generatedAt],
    ["Responsável:", meta.generatedBy],
    [],
    ["RESUMO EXECUTIVO"],
    ["Total de Registos", reportData.executiveSummary?.totalRecords ?? 0],
    ["Total Concluídos", reportData.executiveSummary?.totalCompleted ?? 0],
    ["Total Pendentes", reportData.executiveSummary?.totalPending ?? 0],
    ["Total Atrasados", reportData.executiveSummary?.totalDelayed ?? 0],
    ["Total Críticos", reportData.executiveSummary?.totalCritical ?? 0],
    [],
    ["Filtros aplicados:"],
  ];
  const f = meta.filters || {};
  const filterEntries = [
    ["Estado", f.status], ["Tipo", f.type], ["Técnico", f.technician],
    ["Prioridade", f.priority], ["Categoria", f.category], ["Fabricante", f.manufacturer],
  ].filter(([, v]) => v && v !== "all");
  for (const [label, val] of filterEntries) {
    summaryRows.push([`  ${label}:`, val]);
  }
  summaryRows.push([]);

  // KPIs do resumo executivo
  summaryRows.push(["INDICADORES PRINCIPAIS"]);
  summaryRows.push(["Indicador", "Valor", "Unidade", "Variação"]);
  for (const section of reportData.sections) {
    if (section.type === "summary") {
      for (const item of section.items) {
        summaryRows.push([
          item.label,
          item.value,
          item.unit || "",
          item.variation ? `${item.variation.diff >= 0 ? "+" : ""}${item.variation.pct.toFixed(1)}%` : "",
        ]);
      }
    }
  }
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, summarySheet, "Resumo Executivo");

  // ─── Sheet 2: KPIs ───
  const kpiRows = [["Indicador", "Valor", "Unidade", "Valor Anterior", "Diferença", "Variação %"]];
  for (const section of reportData.sections) {
    if (section.type === "summary" || section.type === "kpis") {
      for (const item of section.items) {
        kpiRows.push([
          item.label,
          item.value,
          item.unit || "",
          item.previous ?? "",
          item.variation ? item.variation.diff : "",
          item.variation ? `${item.variation.pct.toFixed(1)}%` : "",
        ]);
      }
    }
  }
  const kpiSheet = XLSX.utils.aoa_to_sheet(kpiRows);
  XLSX.utils.book_append_sheet(wb, kpiSheet, "KPIs");

  // ─── Sheet 3: Gráficos ───
  const chartRows = [];
  let chartIdx = 1;
  for (const section of reportData.sections) {
    if (section.type === "chart") {
      chartRows.push([`GRÁFICO ${chartIdx}: ${section.title}`]);
      chartRows.push(["Item", "Valor", "Percentagem"]);
      const total = section.data.reduce((s, d) => s + (d.value || 0), 0) || 1;
      for (const item of section.data) {
        chartRows.push([item.name, item.value, `${((item.value / total) * 100).toFixed(1)}%`]);
      }
      chartRows.push([]);
      chartIdx++;
    }
  }
  if (chartRows.length > 0) {
    const chartSheet = XLSX.utils.aoa_to_sheet(chartRows);
    XLSX.utils.book_append_sheet(wb, chartSheet, "Gráficos");
  }

  // ─── Sheet 4: Estatísticas Comparativas ───
  const compRows = [["Indicador", "Período Actual", "Período Anterior", "Diferença", "Variação %", "Tendência"]];
  for (const section of reportData.sections) {
    if (section.type === "comparison") {
      for (const item of section.items) {
        compRows.push([
          item.label,
          item.current,
          item.previous,
          `${item.diff >= 0 ? "+" : ""}${item.diff}`,
          `${item.pct >= 0 ? "+" : ""}${item.pct.toFixed(1)}%`,
          item.trend === "up" ? "↑" : item.trend === "down" ? "↓" : "→",
        ]);
      }
    }
  }
  if (compRows.length > 1) {
    const compSheet = XLSX.utils.aoa_to_sheet(compRows);
    XLSX.utils.book_append_sheet(wb, compSheet, "Estatísticas Comparativas");
  }

  // ─── Sheet 5: Distribuição Percentual ───
  const distRows = [["Categoria", "Quantidade", "Percentagem"]];
  for (const section of reportData.sections) {
    if (section.type === "percentual") {
      for (const item of section.items) {
        distRows.push([item.label, item.count, `${item.percentage.toFixed(1)}%`]);
      }
      distRows.push(["Total", section.total, "100,0%"]);
    }
  }
  if (distRows.length > 1) {
    const distSheet = XLSX.utils.aoa_to_sheet(distRows);
    XLSX.utils.book_append_sheet(wb, distSheet, "Distribuição Percentual");
  }

  // ─── Sheet 6: Principais Destaques ───
  const highlightRows = [["#", "Destaque"]];
  for (const section of reportData.sections) {
    if (section.type === "insights") {
      section.items.forEach((ins, i) => highlightRows.push([i + 1, ins]));
    }
  }
  if (highlightRows.length > 1) {
    const highlightSheet = XLSX.utils.aoa_to_sheet(highlightRows);
    XLSX.utils.book_append_sheet(wb, highlightSheet, "Principais Destaques");
  }

  // ─── Sheet 7: Dados Detalhados ───
  const dataRows = [];
  let tableIdx = 1;
  for (const section of reportData.sections) {
    if (section.type === "table") {
      dataRows.push([`TABELA ${tableIdx}: ${section.title}`]);
      dataRows.push(section.headers);
      for (const row of section.rows) {
        dataRows.push(row);
      }
      dataRows.push([]);
      tableIdx++;
    }
  }
  // Signature
  dataRows.push([]);
  dataRows.push([SIGMA_SIGNATURE]);
  if (dataRows.length > 0) {
    const dataSheet = XLSX.utils.aoa_to_sheet(dataRows);
    XLSX.utils.book_append_sheet(wb, dataSheet, "Dados Detalhados");
  }

  // ─── Sheet 8: Metodologia ───
  const methodRows = [["Indicador", "Definição"]];
  for (const item of METHODOLOGY.items) {
    methodRows.push([item.indicator, item.definition]);
  }
  methodRows.push([]);
  methodRows.push([SIGMA_SIGNATURE]);
  const methodSheet = XLSX.utils.aoa_to_sheet(methodRows);
  XLSX.utils.book_append_sheet(wb, methodSheet, "Metodologia");

  XLSX.writeFile(wb, `SIGMA_${meta.reportType || "relatorio"}_${Date.now()}.xlsx`);
}