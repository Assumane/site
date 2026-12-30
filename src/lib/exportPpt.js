/**
 * PowerPoint (.pptx) export for reports — apresentação executiva com
 * GRÁFICOS NATIVOS (barras, circular, linha) embutidos nos slides.
 * Usa o modelo institucional centralizado (src/lib/pptTemplate.js):
 * cabeçalho/rodapé com logo, numeração e tagline em todos os slides.
 *
 * Estrutura: Capa → Resumo Executivo → KPIs → Evolução (linha) →
 * Distribuição (circular) → Comparação (barras) → Rankings (barras) →
 * Destaques → Dados Detalhados → Metodologia → Encerramento
 */
import { METHODOLOGY } from "./reportsKpis";
import {
  SIGMA_PPT_THEME,
  createSigmaPptState,
  addSigmaCover,
  addSigmaContentSlide,
  addSigmaClosing,
  saveSigmaPpt,
} from "./pptTemplate";

const { DARK, SLATE, LIGHT_BG, PRIMARY, BORDER, CHART_COLORS, FONT, WHITE } = SIGMA_PPT_THEME;

export async function exportReportPpt(reportData, meta, opts = {}) {
  const compact = !!opts.compact;
  const state = createSigmaPptState(meta);
  const exec = reportData.executiveSummary || {};

  const coverTotals = [];
  if (exec.totalRecords > 0) {
    coverTotals.push(
      `Total de Registos: ${exec.totalRecords}`,
      `Concluídos: ${exec.totalCompleted}`,
      `Pendentes: ${exec.totalPending}`,
      `Atrasados: ${exec.totalDelayed}`,
      `Críticos: ${exec.totalCritical}`,
    );
  }
  addSigmaCover(state, { ...meta, coverTotals });

  const summarySection = reportData.sections.find((s) => s.type === "summary");
  if (summarySection) {
    addKpiSlide(state, "Resumo Executivo", summarySection.items);
  }

  for (const section of reportData.sections) {
    if (section.type === "summary") continue;
    if (compact && (section.type === "table" || section.type === "insights")) continue;
    if (section.type === "kpis") addKpiSlide(state, section.title, section.items);
    else if (section.type === "chart") addChartSlide(state, section);
    else if (section.type === "percentual") addPercentualSlide(state, section);
    else if (section.type === "comparison") addComparisonSlide(state, section);
    else if (section.type === "table") addTableSlide(state, section);
    else if (section.type === "insights") addInsightsSlide(state, section);
  }

  // Metodologia
  const methodSlide = addSigmaContentSlide(state, METHODOLOGY.title);
  const methodRows = [["Indicador", "Definição"]];
  for (const item of METHODOLOGY.items) {
    methodRows.push([item.indicator, item.definition]);
  }
  methodSlide.addTable(methodRows, {
    x: 0.5, y: 1.35, w: 12.33, h: 5.6,
    fontSize: 9, headerFill: PRIMARY, headerColor: WHITE, color: DARK,
    colW: [3.5, 8.83], valign: "top", fontFace: FONT,
  });

  addSigmaClosing(state);

  const suffix = compact ? "_Resumo" : "_Completo";
  return saveSigmaPpt(state, `SIGMA_${meta.reportType || "relatorio"}${suffix}_${Date.now()}.pptx`);
}

// ─── Slide builders ───

function addKpiSlide(state, title, items) {
  const slide = addSigmaContentSlide(state, title);
  const { pptx } = state;
  const cols = 4;
  const cardW = 2.8;
  const cardH = 1.45;
  const gap = 0.2;
  const startX = (13.33 - cols * cardW - (cols - 1) * gap) / 2;

  items.slice(0, 12).forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gap);
    const y = 1.5 + row * (cardH + gap);

    slide.addShape(pptx.ShapeType.roundRect, { x, y, w: cardW, h: cardH, fill: { color: LIGHT_BG }, line: { color: BORDER, width: 1 } });
    slide.addText(item.label, { x: x + 0.1, y: y + 0.1, w: cardW - 0.2, h: 0.35, fontSize: 10, color: SLATE, fontFace: FONT });
    slide.addText(`${item.value}${item.unit ? " " + item.unit : ""}`, { x: x + 0.1, y: y + 0.42, w: cardW - 0.2, h: 0.5, fontSize: 22, bold: true, color: DARK, fontFace: FONT });

    if (item.percentage !== undefined && item.percentage > 0) {
      slide.addText(`${item.percentage.toFixed(1)}%`, { x: x + 0.1, y: y + 0.92, w: cardW - 0.2, h: 0.25, fontSize: 11, color: "3B82F6", fontFace: FONT });
    }
    if (item.variation) {
      slide.addText(`${item.variation.diff >= 0 ? "+" : ""}${item.variation.diff} (${item.variation.pct >= 0 ? "+" : ""}${item.variation.pct.toFixed(1)}%)`, {
        x: x + 0.1, y: y + 1.16, w: cardW - 0.2, h: 0.25, fontSize: 9, fontFace: FONT,
        color: item.variation.diff >= 0 ? "16A34A" : "B91C1C",
      });
    }
  });
}

function addChartSlide(state, section) {
  const slide = addSigmaContentSlide(state, section.title, { subtitle: section.subtitle });
  const { pptx } = state;

  if (!section.data || section.data.length === 0) {
    slide.addText("Sem dados para apresentar", { x: 4, y: 3, w: 5, h: 1, fontSize: 16, color: SLATE, align: "center", fontFace: FONT });
    return;
  }

  const labels = section.data.map((d) => String(d.name ?? ""));
  const values = section.data.map((d) => Number(d.value) || 0);
  const y = section.subtitle ? 1.6 : 1.4;
  const h = 5.4;

  if (section.chartType === "pie") {
    slide.addChart(pptx.ChartType.pie, [{ name: section.title, labels, values }], {
      x: 0.5, y, w: 12.33, h,
      showLegend: true, legendPos: "r", legendColor: "475569",
      chartColors: CHART_COLORS, showValue: true, showPercent: true,
      dataBorder: { color: "FFFFFF", pt: 2 },
    });
  } else if (section.chartType === "line") {
    slide.addChart(pptx.ChartType.line, [{ name: "Ocorrências", labels, values }], {
      x: 0.5, y, w: 12.33, h,
      showLegend: false, chartColors: [PRIMARY], lineSize: 3, lineSmooth: true,
      showValue: true, valGridColor: "E2E8F0", catGridColor: "E2E8F0",
    });
  } else {
    slide.addChart(pptx.ChartType.bar, [{ name: section.title, labels, values }], {
      x: 0.5, y, w: 12.33, h,
      barDir: "col", showLegend: false, chartColors: CHART_COLORS,
      showValue: true, valGridColor: "E2E8F0", valAxisMinVal: 0,
      dataBorder: { color: "FFFFFF", pt: 1 },
    });
  }
}

function addPercentualSlide(state, section) {
  const slide = addSigmaContentSlide(state, section.title);
  const { pptx } = state;

  const rows = [["Categoria", "Quantidade", "Percentagem"]];
  for (const item of section.items) {
    rows.push([item.label, String(item.count), `${item.percentage.toFixed(1)}%`]);
  }
  rows.push(["Total", String(section.total), "100,0%"]);
  slide.addTable(rows, {
    x: 0.5, y: 1.4, w: 6,
    fontSize: 11, headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    colW: [3, 1.5, 1.5],
  });

  slide.addChart(pptx.ChartType.pie, [{
    name: "Distribuição",
    labels: section.items.map((i) => String(i.label ?? "")),
    values: section.items.map((i) => Number(i.count) || 0),
  }], {
    x: 7, y: 1.4, w: 5.8, h: 5.4,
    showLegend: true, legendPos: "b", chartColors: CHART_COLORS, showPercent: true,
    dataBorder: { color: "FFFFFF", pt: 2 },
  });
}

function addComparisonSlide(state, section) {
  const slide = addSigmaContentSlide(state, section.title);
  const { pptx } = state;

  const rows = [["Indicador", section.currentLabel || "Actual", section.previousLabel || "Anterior", "Variação %"]];
  for (const item of section.items.slice(0, 10)) {
    rows.push([
      item.label,
      String(item.current),
      String(item.previous),
      `${item.pct >= 0 ? "+" : ""}${item.pct.toFixed(1)}%`,
    ]);
  }
  slide.addTable(rows, {
    x: 0.5, y: 1.4, w: 6.5,
    fontSize: 9, headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    colW: [2.5, 1.2, 1.3, 1.5],
  });

  const compItems = section.items.slice(0, 8);
  const compLabels = compItems.map((i) => String(i.label ?? "").substring(0, 15));
  slide.addChart(pptx.ChartType.bar, [
    { name: section.currentLabel || "Actual", labels: compLabels, values: compItems.map((i) => Number(i.current) || 0) },
    { name: section.previousLabel || "Anterior", labels: compLabels, values: compItems.map((i) => Number(i.previous) || 0) },
  ], {
    x: 7.2, y: 1.4, w: 5.6, h: 5.4,
    barDir: "col", showLegend: true, legendPos: "b",
    chartColors: [PRIMARY, "94A3B8"], valGridColor: "E2E8F0", valAxisMinVal: 0,
    dataBorder: { color: "FFFFFF", pt: 1 },
  });
}

function addTableSlide(state, section) {
  const slide = addSigmaContentSlide(state, section.title);
  const rows = [section.headers, ...section.rows.slice(0, 15)];
  slide.addTable(rows, {
    x: 0.5, y: 1.4, w: 12.33,
    fontSize: 10, headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 },
    colW: section.headers.map(() => 12.33 / section.headers.length),
  });
}

function addInsightsSlide(state, section) {
  const slide = addSigmaContentSlide(state, section.title);
  const text = section.items.map((ins, i) => `${i + 1}. ${ins}`).join("\n\n");
  slide.addText(text, {
    x: 0.5, y: 1.4, w: 12.33, h: 5.4,
    fontSize: 14, color: "334155", valign: "top", lineSpacingMultiple: 1.3, fontFace: FONT,
  });
}