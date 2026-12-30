/**
 * Exportações profissionais do Relatório Mensal SIGMA-MECTS, SA.
 * Gera ficheiros reais .docx (Word), .pptx (PowerPoint) e .xlsx (Excel)
 * seguindo o modelo institucional — não ficheiros .txt/.html de placeholder.
 * Reutiliza o template PPT centralizado (pptTemplate.js) para o PowerPoint.
 */
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, AlignmentType,
  PageBreak, ShadingType,
} from "docx";
import * as XLSX from "xlsx";
import {
  SIGMA_PPT_THEME,
  createSigmaPptState,
  addSigmaCover,
  addSigmaContentSlide,
  addSigmaClosing,
  saveSigmaPpt,
} from "./pptTemplate";

const BLUE = SIGMA_PPT_THEME.PRIMARY;
const SLATE = SIGMA_PPT_THEME.SLATE;
const LIGHT_BG = SIGMA_PPT_THEME.LIGHT_BG;
const WHITE = SIGMA_PPT_THEME.WHITE;
const DARK = SIGMA_PPT_THEME.DARK;
const FONT = SIGMA_PPT_THEME.FONT;

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function siteLabel(corridor) {
  return corridor && corridor !== "all" ? `Corredor ${corridor}` : "Todos os Corredores / Geral";
}

function monthKey(month, year) {
  return `${MONTHS[month - 1]}_${year}`;
}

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

// ─── Word (.docx) ───
export async function exportMonthlyReportWord(ctx) {
  const {
    month, year, corridor, technician,
    filteredRepaired = [], partConsumption = [],
    byType = {}, totalCost = 0, monthLabel = "", currentUser,
  } = ctx;

  const children = [];

  // Capa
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
    children: [new TextRun({ text: "Relatório Mensal de Reparações e Consumo", size: 36, color: BLUE })],
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: monthLabel || `${MONTHS[month - 1]} de ${year}`, size: 24, color: SLATE })],
    spacing: { after: 50 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Site / Região: ${siteLabel(corridor)}`, size: 20, color: SLATE })],
    spacing: { after: 200 },
  }));
  if (technician && technician !== "all") {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: `Técnico: ${technician}`, size: 18, color: SLATE })],
    }));
  }
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Gerado por: ${currentUser?.full_name || "Sistema"} em ${new Date().toLocaleDateString("pt-PT")}`, size: 18, color: SLATE })],
  }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  // Resumo
  const heading = (text, level = HeadingLevel.HEADING_1) => new Paragraph({
    heading: level,
    children: [new TextRun({ text, bold: true, color: BLUE, size: level === HeadingLevel.HEADING_1 ? 28 : 22 })],
    spacing: { after: 120, before: 200 },
  });

  children.push(heading("Resumo Executivo"));
  const totalRepaired = filteredRepaired.length;
  const totalPartsQty = partConsumption.reduce((s, r) => s + r.qty, 0);
  children.push(new Paragraph({
    children: [new TextRun({ text: `Selos Reparados: ${totalRepaired}  |  Consumíveis Usados: ${totalPartsQty}  |  Custo Total: ${totalCost > 0 ? totalCost.toFixed(2) + " MZN" : "—"}`, size: 20, color: DARK })],
  }));

  // Reparações por tipo
  children.push(heading("Reparações por Tipo de Selo"));
  const typeRows = [
    new TableRow({ tableHeader: true, children: ["Tipo", "Quantidade", "% do Total"].map(h => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: BLUE },
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: WHITE, size: 18 })] })],
    })) }),
    ...Object.entries(byType).filter(([, v]) => v > 0).map(([type, count], idx) => new TableRow({
      children: [
        type,
        String(count),
        `${totalRepaired > 0 ? ((count / totalRepaired) * 100).toFixed(1) : "0.0"}%`,
      ].map(c => new TableCell({
        shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
        children: [new Paragraph({ children: [new TextRun({ text: c, size: 18 })] })],
      })),
    })),
  ];
  children.push(new Table({ rows: typeRows, width: { size: 100, type: WidthType.PERCENTAGE } }));

  // Consumo de peças
  if (partConsumption.length > 0) {
    children.push(heading("Consumo de Peças e Consumíveis"));
    const partsHeader = new TableRow({ tableHeader: true, children: ["Peça", "Código", "Quantidade", "Custo (MZN)"].map(h => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: BLUE },
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: WHITE, size: 18 })] })],
    })) });
    const partsBody = partConsumption.map((r, idx) => new TableRow({
      children: [
        r.name || "",
        r.code || "",
        String(r.qty || 0),
        r.cost > 0 ? r.cost.toFixed(2) : "—",
      ].map(c => new TableCell({
        shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
        children: [new Paragraph({ children: [new TextRun({ text: c, size: 18 })] })],
      })),
    }));
    children.push(new Table({ rows: [partsHeader, ...partsBody], width: { size: 100, type: WidthType.PERCENTAGE } }));
  }

  // Lista de reparações
  if (filteredRepaired.length > 0) {
    children.push(heading("Selos Reparados no Período"));
    const repHeader = new TableRow({ tableHeader: true, children: ["Nº Equipamento", "Tipo", "Corredor", "Data Reparação"].map(h => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: BLUE },
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: WHITE, size: 18 })] })],
    })) });
    const repBody = filteredRepaired.slice(0, 50).map((eq, idx) => new TableRow({
      children: [
        eq.equipment_number || "—",
        eq.seal_type || "—",
        eq.corridor || "—",
        eq.repair_date || "—",
      ].map(c => new TableCell({
        shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
        children: [new Paragraph({ children: [new TextRun({ text: String(c), size: 18 })] })],
      })),
    }));
    children.push(new Table({ rows: [repHeader, ...repBody], width: { size: 100, type: WidthType.PERCENTAGE } }));
  }

  children.push(new Paragraph({ children: [], spacing: { before: 400 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção", bold: true, size: 20, color: BLUE })],
  }));

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `Relatorio_Mensal_SIGMA_${monthKey(month, year)}.docx`);
}

// ─── Excel (.xlsx) ───
export async function exportMonthlyReportExcel(ctx) {
  const {
    month, year, corridor, technician,
    filteredRepaired = [], partConsumption = [],
    byType = {}, totalCost = 0,
  } = ctx;

  const wb = XLSX.utils.book_new();

  // Folha 1 — Resumo
  const summary = [
    ["SIGMA-MECTS, SA — Relatório Mensal"],
    [`${MONTHS[month - 1]} de ${year}`],
    [`Site / Região: ${siteLabel(corridor)}`],
    [technician && technician !== "all" ? `Técnico: ${technician}` : "Técnico: Todos"],
    [],
    ["Indicador", "Valor"],
    ["Selos Reparados", filteredRepaired.length],
    ["Consumíveis Usados", partConsumption.reduce((s, r) => s + r.qty, 0)],
    ["Tipos de Peças", partConsumption.length],
    ["Custo Total (MZN)", totalCost],
    [],
    ["Reparações por Tipo de Selo", "Quantidade"],
    ...Object.entries(byType).filter(([, v]) => v > 0).map(([t, c]) => [t, c]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Resumo");

  // Folha 2 — Reparações
  const repHeader = ["Nº Equipamento", "Tipo", "Corredor", "Fabricante", "Data Reparação", "Notas"];
  const repRows = filteredRepaired.map(eq => [
    eq.equipment_number || "", eq.seal_type || "", eq.corridor || "",
    eq.supplier || "", eq.repair_date || "", eq.repair_notes || "",
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([repHeader, ...repRows]), "Reparações");

  // Folha 3 — Consumo de peças
  if (partConsumption.length > 0) {
    const partsHeader = ["Peça", "Código", "Quantidade", "Custo (MZN)"];
    const partsRows = partConsumption.map(r => [r.name || "", r.code || "", r.qty || 0, r.cost || 0]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([partsHeader, ...partsRows]), "Consumo Peças");
  }

  XLSX.writeFile(wb, `Relatorio_Mensal_SIGMA_${monthKey(month, year)}.xlsx`);
}

// ─── PowerPoint (.pptx) ───
export async function exportMonthlyReportPptx(ctx) {
  const {
    month, year, corridor, technician,
    filteredRepaired = [], partConsumption = [],
    byType = {}, totalCost = 0, monthLabel = "", currentUser,
  } = ctx;

  const meta = {
    reportTitle: "Relatório Mensal",
    periodLabel: monthLabel || `${MONTHS[month - 1]} de ${year}`,
    siteLabel: siteLabel(corridor),
    generatedAt: new Date().toLocaleString("pt-PT"),
    generatedBy: currentUser?.full_name || "Sistema",
    filters: { corridor },
  };

  const state = createSigmaPptState(meta);
  const totalRepaired = filteredRepaired.length;
  const totalPartsQty = partConsumption.reduce((s, r) => s + r.qty, 0);

  const coverTotals = [
    `Selos Reparados: ${totalRepaired}`,
    `Consumíveis: ${totalPartsQty}`,
    `Custo Total: ${totalCost > 0 ? totalCost.toFixed(0) + " MZN" : "—"}`,
  ];
  if (technician && technician !== "all") coverTotals.push(`Técnico: ${technician}`);
  addSigmaCover(state, { ...meta, coverTotals });

  // Slide — KPIs
  const kpiSlide = addSigmaContentSlide(state, "Resumo Executivo");
  const { pptx } = state;
  const kpis = [
    { label: "Selos Reparados", value: String(totalRepaired) },
    { label: "Consumíveis Usados", value: String(totalPartsQty) },
    { label: "Tipos de Peças", value: String(partConsumption.length) },
    { label: "Custo Total (MZN)", value: totalCost > 0 ? totalCost.toFixed(0) : "—" },
  ];
  const cardW = 2.8, cardH = 1.6, gap = 0.25;
  const startX = (13.33 - 4 * cardW - 3 * gap) / 2;
  kpis.forEach((k, i) => {
    const x = startX + i * (cardW + gap);
    kpiSlide.addShape(pptx.ShapeType.roundRect, { x, y: 1.6, w: cardW, h: cardH, fill: { color: LIGHT_BG }, line: { color: SIGMA_PPT_THEME.BORDER, width: 1 } });
    kpiSlide.addText(k.label, { x: x + 0.1, y: 1.75, w: cardW - 0.2, h: 0.35, fontSize: 11, color: SLATE, align: "center", fontFace: FONT });
    kpiSlide.addText(k.value, { x: x + 0.1, y: 2.2, w: cardW - 0.2, h: 0.6, fontSize: 26, bold: true, color: DARK, align: "center", fontFace: FONT });
  });

  // Slide — Reparações por tipo (gráfico circular)
  const typePairs = Object.entries(byType).filter(([, v]) => v > 0);
  if (typePairs.length > 0) {
    const typeSlide = addSigmaContentSlide(state, "Reparações por Tipo de Selo");
    typeSlide.addChart(pptx.ChartType.pie, [{
      name: "Tipos",
      labels: typePairs.map(([t]) => t),
      values: typePairs.map(([, c]) => c),
    }], {
      x: 0.5, y: 1.4, w: 12.33, h: 5.4,
      showLegend: true, legendPos: "b", showPercent: true,
      chartColors: SIGMA_PPT_THEME.CHART_COLORS,
      dataBorder: { color: WHITE, pt: 2 },
    });
  }

  // Slide — Consumo de peças (tabela + gráfico)
  if (partConsumption.length > 0) {
    const partsSlide = addSigmaContentSlide(state, "Consumo de Peças");
    const top = partConsumption.slice(0, 10);
    const rows = [["Peça", "Código", "Qty", "Custo (MZN)"]];
    top.forEach(r => rows.push([r.name || "", r.code || "", String(r.qty || 0), r.cost > 0 ? r.cost.toFixed(0) : "—"]));
    partsSlide.addTable(rows, {
      x: 0.5, y: 1.4, w: 6.5,
      fontSize: 10, headerFill: BLUE, headerColor: WHITE, color: DARK, fontFace: FONT,
      colW: [2.6, 1.4, 0.8, 1.7],
    });
    partsSlide.addChart(pptx.ChartType.bar, [{
      name: "Quantidade",
      labels: top.map(r => String(r.name ?? "").substring(0, 18)),
      values: top.map(r => Number(r.qty) || 0),
    }], {
      x: 7.2, y: 1.4, w: 5.6, h: 5.4,
      barDir: "col", showLegend: false, chartColors: [BLUE],
      valAxisMinVal: 0, dataBorder: { color: WHITE, pt: 1 },
    });
  }

  // Slide — Lista de reparações (tabela)
  if (filteredRepaired.length > 0) {
    const listSlide = addSigmaContentSlide(state, "Selos Reparados no Período");
    const repRows = [["Nº", "Tipo", "Corredor", "Data"]];
    filteredRepaired.slice(0, 12).forEach(eq => repRows.push([
      eq.equipment_number || "—", eq.seal_type || "—", eq.corridor || "—", eq.repair_date || "—",
    ]));
    listSlide.addTable(repRows, {
      x: 0.5, y: 1.4, w: 12.33,
      fontSize: 10, headerFill: BLUE, headerColor: WHITE, color: DARK, fontFace: FONT,
      colW: [3.5, 3, 3, 2.83],
    });
  }

  addSigmaClosing(state);
  return saveSigmaPpt(state, `Relatorio_Mensal_SIGMA_${monthKey(month, year)}.pptx`);
}