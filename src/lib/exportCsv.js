/**
 * CSV export for reports — preserves structured data for analysis.
 * Includes metadata header, KPIs, comparative statistics, distribution,
 * chart data (for reconstruction), and detailed data tables — all in one
 * CSV file with section separators.
 */
import { METHODOLOGY } from "./reportsKpis";

const SIGMA_SIGNATURE = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";

function csvCell(val) {
  if (val === undefined || val === null) return "";
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowToCsv(row) {
  return row.map(csvCell).join(",");
}

export function exportReportCsv(reportData, meta) {
  const lines = [];

  // ─── Metadata header ───
  lines.push(`# SIGMA-MECTS, SA — ${meta.reportTitle || "Relatório"}`);
  lines.push(`# Sistema Integrado de Gestão e Manutenção`);
  lines.push(`# Período: ${meta.periodLabel || ""} (${meta.periodRange || ""})`);
  const siteLabel = meta?.filters?.corridor && meta.filters.corridor !== "all"
    ? `Corredor ${meta.filters.corridor}` : "Todos os Corredores / Geral";
  lines.push(`# Site / Região: ${siteLabel}`);
  lines.push(`# Data de geração: ${meta.generatedAt}`);
  lines.push(`# Responsável: ${meta.generatedBy}`);
  lines.push("");
  lines.push("# RESUMO EXECUTIVO");
  const exec = reportData.executiveSummary || {};
  lines.push(`# Total de Registos: ${exec.totalRecords ?? 0}`);
  lines.push(`# Concluídos: ${exec.totalCompleted ?? 0}`);
  lines.push(`# Pendentes: ${exec.totalPending ?? 0}`);
  lines.push(`# Atrasados: ${exec.totalDelayed ?? 0}`);
  lines.push(`# Críticos: ${exec.totalCritical ?? 0}`);
  lines.push("");

  // ─── KPIs ───
  lines.push("# KPIs");
  lines.push(rowToCsv(["Indicador", "Valor", "Unidade", "Valor Anterior", "Diferença", "Variação %"]));
  for (const section of reportData.sections) {
    if (section.type === "summary" || section.type === "kpis") {
      for (const item of section.items) {
        lines.push(rowToCsv([
          item.label,
          item.value,
          item.unit || "",
          item.previous ?? "",
          item.variation ? item.variation.diff : "",
          item.variation ? `${item.variation.pct.toFixed(1)}%` : "",
        ]));
      }
    }
  }
  lines.push("");

  // ─── Estatísticas Comparativas ───
  for (const section of reportData.sections) {
    if (section.type === "comparison") {
      lines.push("# ESTATÍSTICAS COMPARATIVAS");
      lines.push(rowToCsv(["Indicador", section.currentLabel || "Actual", section.previousLabel || "Anterior", "Diferença", "Variação %"]));
      for (const item of section.items) {
        lines.push(rowToCsv([
          item.label,
          item.current,
          item.previous,
          `${item.diff >= 0 ? "+" : ""}${item.diff}`,
          `${item.pct >= 0 ? "+" : ""}${item.pct.toFixed(1)}%`,
        ]));
      }
      lines.push("");
    }
  }

  // ─── Distribuição Percentual ───
  for (const section of reportData.sections) {
    if (section.type === "percentual") {
      lines.push("# DISTRIBUIÇÃO PERCENTUAL");
      lines.push(rowToCsv(["Categoria", "Quantidade", "Percentagem"]));
      for (const item of section.items) {
        lines.push(rowToCsv([item.label, item.count, `${item.percentage.toFixed(1)}%`]));
      }
      lines.push(rowToCsv(["Total", section.total, "100,0%"]));
      lines.push("");
    }
  }

  // ─── Dados para reconstrução de gráficos ───
  for (const section of reportData.sections) {
    if (section.type === "chart") {
      lines.push(`# GRÁFICO: ${section.title}`);
      lines.push(rowToCsv(["Item", "Valor", "Percentagem"]));
      const total = section.data.reduce((s, d) => s + (d.value || 0), 0) || 1;
      for (const item of section.data) {
        lines.push(rowToCsv([item.name, item.value, `${((item.value / total) * 100).toFixed(1)}%`]));
      }
      lines.push("");
    }
  }

  // ─── Principais Destaques ───
  for (const section of reportData.sections) {
    if (section.type === "insights") {
      lines.push("# PRINCIPAIS DESTAQUES");
      lines.push(rowToCsv(["#", "Destaque"]));
      section.items.forEach((ins, i) => lines.push(rowToCsv([i + 1, ins])));
      lines.push("");
    }
  }

  // ─── Dados Detalhados (tabelas) ───
  for (const section of reportData.sections) {
    if (section.type === "table") {
      lines.push(`# TABELA: ${section.title}`);
      lines.push(rowToCsv(section.headers));
      for (const row of section.rows) {
        lines.push(rowToCsv(row));
      }
      lines.push("");
    }
  }

  // ─── Signature ───
  lines.push("");
  lines.push(`# ${SIGMA_SIGNATURE}`);

  const csv = lines.join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `SIGMA_${meta.reportType || "relatorio"}_${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}