/**
 * Word (.docx) export for reports — executive document with
 * CHART IMAGES embedded (rendered via canvas → PNG → ImageRun).
 *
 * Structure: Cover → KPIs → Charts (images) → Comparisons →
 * Distribution → Rankings → Highlights → Tables → Methodology → Signature
 */
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, AlignmentType,
  PageBreak, ShadingType, ImageRun,
} from "docx";
import { METHODOLOGY } from "./reportsKpis";
import { renderBarChart, renderPieChart, renderLineChart, dataUrlToUint8Array } from "./chartRenderer";

const SIGMA_SIGNATURE = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";
const BLUE = "213773";
const LIGHT_BG = "F5F7FA";
const SLATE = "64748B";

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function heading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({
    heading: level,
    children: [new TextRun({ text, bold: true, color: BLUE, size: level === HeadingLevel.HEADING_1 ? 28 : 22 })],
    spacing: { after: 120, before: 200 },
  });
}

function kpiTable(items) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    const cells = [];
    for (let j = 0; j < 2; j++) {
      const item = items[i + j];
      if (item) {
        const parts = [
          new Paragraph({ children: [new TextRun({ text: item.label, color: SLATE, size: 16 })] }),
          new Paragraph({ children: [new TextRun({ text: `${item.value}${item.unit ? " " + item.unit : ""}`, bold: true, size: 24, color: "0F172A" })] }),
        ];
        if (item.percentage !== undefined && item.percentage > 0) {
          parts.push(new Paragraph({ children: [new TextRun({ text: `${item.percentage.toFixed(1)}% do total`, size: 14, color: "3B82F6" })] }));
        }
        if (item.variation) {
          parts.push(new Paragraph({ children: [new TextRun({ text: `${item.variation.diff >= 0 ? "+" : ""}${item.variation.diff} (${item.variation.pct >= 0 ? "+" : ""}${item.variation.pct.toFixed(1)}%)`, size: 14, color: item.variation.diff >= 0 ? "16A34A" : "B91C1C" })] }));
        }
        cells.push(new TableCell({
          shading: { type: ShadingType.CLEAR, fill: LIGHT_BG },
          children: parts,
        }));
      } else {
        cells.push(new TableCell({ children: [new Paragraph({ children: [] })] }));
      }
    }
    rows.push(new TableRow({ children: cells }));
  }
  return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: [5000, 5000] });
}

function dataTable(headers, dataRows) {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: BLUE },
      children: [new Paragraph({ children: [new TextRun({ text: String(h), bold: true, color: "FFFFFF", size: 18 })] })],
    })),
  });
  const bodyRows = dataRows.map((row, idx) => new TableRow({
    children: row.map((cell) => new TableCell({
      shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
      children: [new Paragraph({ children: [new TextRun({ text: String(cell ?? ""), size: 18 })] })],
    })),
  }));
  return new Table({ rows: [headerRow, ...bodyRows], width: { size: 100, type: WidthType.PERCENTAGE } });
}

function chartImage(section) {
  const renderFn = section.chartType === "pie"
    ? renderPieChart
    : section.chartType === "line"
    ? renderLineChart
    : renderBarChart;
  const dims = section.chartType === "pie" ? { width: 600, height: 400 } : { width: 800, height: 400 };
  const imgDataUrl = renderFn(section.data, { ...dims, title: section.title });
  const imgBytes = dataUrlToUint8Array(imgDataUrl);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new ImageRun({ data: imgBytes, transformation: { width: 550, height: section.chartType === "pie" ? 280 : 250 } })],
    spacing: { after: 100 },
  });
}

export async function exportReportWord(reportData, meta) {
  const children = [];
  const exec = reportData.executiveSummary || {};

  // ─── Cover ───
  children.push(new Paragraph({ children: [], spacing: { before: 2000 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "SIGMA-MECTS, SA", bold: true, size: 48, color: BLUE })],
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Sistema Integrado de Gestão e Manutenção", size: 22, color: SLATE })],
    spacing: { after: 200 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.reportTitle || "Relatório", size: 36, color: BLUE })],
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.periodLabel || "", size: 24, color: SLATE })],
    spacing: { after: 50 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.periodRange || "", size: 22, color: SLATE })],
    spacing: { after: 50 },
  }));
  const siteLabel = meta?.filters?.corridor && meta.filters.corridor !== "all"
    ? `Corredor ${meta.filters.corridor}` : "Todos os Corredores / Geral";
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Site / Região: ${siteLabel}`, size: 20, color: SLATE })],
    spacing: { after: 200 },
  }));

  // Executive totals
  if (exec.totalRecords > 0) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "RESUMO EXECUTIVO", bold: true, size: 20, color: BLUE })],
      spacing: { after: 80 },
    }));
    const execText = [
      `Total de Registos: ${exec.totalRecords}`,
      `Concluídos: ${exec.totalCompleted}`,
      `Pendentes: ${exec.totalPending}`,
      `Atrasados: ${exec.totalDelayed}`,
      `Críticos: ${exec.totalCritical}`,
    ].join("   |   ");
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: execText, size: 18, color: SLATE })],
      spacing: { after: 200 },
    }));
  }

  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Data de geração: ${meta.generatedAt}`, size: 18, color: SLATE })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Responsável: ${meta.generatedBy}`, size: 18, color: SLATE })],
  }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ─── Sections ───
  for (const section of reportData.sections) {
    children.push(heading(section.title));

    if (section.type === "summary" || section.type === "kpis") {
      children.push(kpiTable(section.items));
    } else if (section.type === "table") {
      children.push(dataTable(section.headers, section.rows));
    } else if (section.type === "chart") {
      if (section.subtitle) {
        children.push(new Paragraph({
          children: [new TextRun({ text: section.subtitle, italics: true, color: SLATE, size: 16 })],
          spacing: { after: 80 },
        }));
      }
      children.push(chartImage(section));
      // Data table below chart
      const total = section.data.reduce((s, d) => s + (d.value || 0), 0) || 1;
      children.push(dataTable(
        ["Item", "Valor", "Percentagem"],
        section.data.map((d) => [d.name, d.value, `${((d.value / total) * 100).toFixed(1)}%`])
      ));
    } else if (section.type === "percentual") {
      const rows = section.items.map((item) => [item.label, String(item.count), `${item.percentage.toFixed(1)}%`]);
      rows.push(["Total", String(section.total), "100,0%"]);
      children.push(dataTable(["Categoria", "Quantidade", "Percentagem"], rows));
    } else if (section.type === "comparison") {
      const rows = section.items.map((item) => [
        item.label,
        String(item.current),
        String(item.previous),
        `${item.diff >= 0 ? "+" : ""}${item.diff}`,
        `${item.pct >= 0 ? "+" : ""}${item.pct.toFixed(1)}%`,
      ]);
      children.push(dataTable(
        ["Indicador", section.currentLabel || "Actual", section.previousLabel || "Anterior", "Diferença", "Variação %"],
        rows
      ));
    } else if (section.type === "insights") {
      for (let i = 0; i < section.items.length; i++) {
        children.push(new Paragraph({
          children: [
            new TextRun({ text: `${i + 1}. `, bold: true, color: "F59E0B", size: 20 }),
            new TextRun({ text: section.items[i], size: 20, color: "334155" }),
          ],
          spacing: { after: 100 },
        }));
      }
    }
  }

  // ─── Methodology ───
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(heading(METHODOLOGY.title));
  for (const item of METHODOLOGY.items) {
    children.push(new Paragraph({
      children: [new TextRun({ text: item.indicator, bold: true, size: 20, color: BLUE })],
      spacing: { before: 120, after: 40 },
    }));
    children.push(new Paragraph({
      children: [new TextRun({ text: item.definition, size: 18, color: SLATE })],
      spacing: { after: 80 },
    }));
  }

  // ─── Signature ───
  children.push(new Paragraph({ children: [], spacing: { before: 400 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: SIGMA_SIGNATURE, bold: true, size: 20, color: BLUE })],
    spacing: { before: 200 },
  }));

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `SIGMA_${meta.reportType || "relatorio"}_${Date.now()}.docx`);
}