/**
 * Geração do Relatório Executivo de Reconciliação de Selos — SIGMA-MECTS, SA.
 *
 * Estrutura completa (11 secções) conforme especificação, com exportação
 * para PowerPoint (modelo institucional), PDF e Excel (multi-folha).
 * Todos os valores provêm do motor de estatísticas — sem dados fictícios.
 */
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, AlignmentType,
  PageBreak, ShadingType,
} from "docx";
import {
  SIGMA_PPT_THEME, createSigmaPptState, addSigmaCover,
  addSigmaContentSlide, addSigmaClosing, saveSigmaPpt,
} from "./pptTemplate";
import {
  buildExecutiveSummary, buildActionPlan, buildExecutiveConclusion,
} from "./sealReconciliationStats";
import { getStateLabel, DIVERGENCE_TYPES } from "./sealReconciliation";

const BLUE = SIGMA_PPT_THEME.PRIMARY;
const WORD_BLUE = BLUE;          // "213773"
const WORD_LIGHT_BG = "F5F7FA";
const WORD_SLATE = "64748B";

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-PT", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function metaFromContext(ctx) {
  const scope = ctx.filters?.corridor && ctx.filters.corridor !== "all"
    ? `Corredor ${ctx.filters.corridor}`
    : "Todos os Corredores / Geral";
  const period = ctx.filters?.dateFrom && ctx.filters?.dateTo
    ? `${ctx.filters.dateFrom} a ${ctx.filters.dateTo}`
    : `Dados acumulados até ${ctx.stats.selectedDay}`;
  return {
    reportTitle: "Relatório de Reconciliação Avançada de Selos e Gestão de Activos",
    periodLabel: scope,
    periodRange: period,
    generatedAt: fmtDate(new Date().toISOString()),
    generatedBy: ctx.userName || "SIGMA",
    contextLabel: scope,
  };
}

// ===== Helpers de tabelas =====
function indicatorsTable(stats) {
  return [
    ["Indicador", "Quantidade", "Percentagem", "Período de referência", "Interpretação"],
    ["Total de Selos", stats.totalSelos, "100%", stats.selectedDay, "Universo activo de reconciliação"],
    ["Selos Confirmados", stats.confirmados, `${stats.pctConfirmados}%`, stats.selectedDay, "Validação registada"],
    ["Selos Pendentes", stats.pendentes, `${stats.pctPendentes}%`, stats.selectedDay, "Aguardam confirmação"],
    ["Não Confirm. há 60+ dias", stats.alerta60, "—", stats.selectedDay, "Acumulado ≥ 60 dias (sobrepõe-se)"],
    ["Não Confirm. há 75+ dias", stats.alerta75, "—", stats.selectedDay, "Acumulado ≥ 75 dias (sobrepõe-se)"],
    ["Não Confirm. há 90+ dias", stats.alerta90, "—", stats.selectedDay, "Investigação prioritária"],
    ["QR Não Cadastrados", stats.qrNaoCadastrados, "—", stats.selectedDay, "Leituras sem correspondência"],
    ["Selos Duplicados", stats.duplicadosRegistos, "—", stats.selectedDay, `Registos afectados (${stats.duplicadosOcorrencias} oc.)`],
    ["Validações Diárias", stats.validacoesDiarias, "—", stats.selectedDay, `No dia ${stats.selectedDay}`],
    ["Validações Gerais", stats.validacoesGerais, "—", stats.selectedDay, "Total no período"],
    ["Selos Únicos Validados", stats.uniqueValidated, `${stats.taxaValidacao}%`, stats.selectedDay, "Distinto de nº de operações"],
    ["Taxa de Reconciliação", "—", `${stats.taxaReconciliacao}%`, stats.selectedDay, "Confirmados / Total"],
  ];
}

function pendingByAgeTable(stats) {
  return [
    ["Categoria de Antiguidade", "Quantidade", "Percentagem"],
    ...stats.ageDistribution.map(b => [b.label, b.count, stats.pendentes ? `${Math.round((b.count / stats.pendentes) * 1000) / 10}%` : "0%"]),
    ["Total Pendentes", stats.pendentes, "100%"],
  ];
}

function corridorTable(stats) {
  return [
    ["Corredor", "Total", "Confirmados", "Pendentes", "Taxa Reconciliação"],
    ...stats.byCorridor.map(c => [c.name, c.total, c.confirmados, c.pendentes, `${c.total ? Math.round((c.confirmados / c.total) * 100) : 0}%`]),
  ];
}

function terminalTable(stats) {
  return [
    ["Terminal / Localização", "Total", "Confirmados", "Pendentes", "Taxa Confirmação"],
    ...stats.byTerminal.map(t => [t.name, t.total, t.confirmados, t.pendentes, `${t.total ? Math.round((t.confirmados / t.total) * 100) : 0}%`]),
  ];
}

function validationsTable(stats, validations) {
  const rows = [["Data", "Número", "Utilizador", "Localização", "Resultado", "Tipo Inventário"]];
  (validations || []).slice(0, 200).forEach(v => {
    rows.push([
      fmtDate(v.validation_date), v.seal_number || "—", v.user_name || "—",
      v.location || "—", v.result || "—",
      v.inventory_type === "diario" ? "Diário" : "Geral",
    ]);
  });
  return rows;
}

function divergencesTable(stats) {
  if (stats.divergencesByType.length === 0) return [["Tipo", "Total", "Pendentes", "Resolvidas"]];
  return [
    ["Tipo", "Total", "Pendentes", "Resolvidas"],
    ...stats.divergencesByType.map(d => [
      DIVERGENCE_TYPES.find(t => t.key === d.type)?.label || d.type,
      d.count, d.pendente, d.resolvido,
    ]),
  ];
}

function actionPlanTable(plan) {
  return [
    ["Problema", "Evidência", "Acção Recomendada", "Prioridade", "Área Responsável", "Prazo", "Estado"],
    ...plan.map(p => [p.problema, p.evidencia, p.acao, p.prioridade, p.area, p.prazo, p.estado]),
  ];
}

function annexTable(ctx) {
  const rows = [["Nº", "QR", "Tipo", "Fabricante", "Corredor", "Localização", "Estado", "Confirmação", "Última Validação", "Dias"]];
  ctx.stats.universe.forEach(s => {
    const lastVal = s.last_inventory_validation || s.last_physical_confirmation_date;
    const days = ctx.stats.pendingSeals.includes(s)
      ? Math.max(0, Math.round((Date.now() - new Date(lastVal || s.entry_date || s.created_date).getTime()) / 86400000))
      : 0;
    rows.push([
      s.equipment_number || "—", s.qr_code || "—", s.seal_type || "—", s.supplier || "—",
      s.corridor || "—", s.current_location || s.location || "—", getStateLabel(s.status),
      s.physical_status === "confirmado" ? "Confirmado" : "Pendente",
      lastVal ? fmtDate(lastVal) : "—", days,
    ]);
  });
  return rows;
}

// ===================== POWERPOINT =====================
// compact = true → versão resumida (capa + sumário + indicadores + reconciliação + conclusão)
// compact = false (padrão) → relatório executivo completo (11 secções)
export async function exportReconciliationPpt(ctx, opts = {}) {
  const stats = ctx.stats;
  const compact = !!opts.compact;
  const meta = metaFromContext(ctx);
  const state = createSigmaPptState(meta);
  const { PRIMARY, WHITE, DARK, BORDER, FONT } = SIGMA_PPT_THEME;

  addSigmaCover(state, meta);

  const summarySlide = addSigmaContentSlide(state, "1. Sumário Executivo");
  summarySlide.addText(buildExecutiveSummary(stats, ctx.filters), {
    x: 0.5, y: 1.4, w: 12.33, h: 5.5, fontSize: 13, color: DARK, fontFace: FONT, valign: "top", lineSpacingMultiple: 1.3,
  });

  const indSlide = addSigmaContentSlide(state, "2. Indicadores Gerais");
  indSlide.addTable(indicatorsTable(stats), {
    x: 0.5, y: 1.4, w: 12.33, fontSize: 10,
    headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 }, colW: [3.5, 2, 2, 2.83, 2],
  });

  const recSlide = addSigmaContentSlide(state, "3. Análise da Reconciliação");
  const recPairs = [["Confirmados", stats.confirmados], ["Pendentes", stats.pendentes]].filter(p => p[1] > 0);
  if (recPairs.length > 0) {
    recSlide.addChart(state.pptx.ChartType.pie, [{
      name: "Selos", labels: recPairs.map(p => p[0]), values: recPairs.map(p => p[1]),
    }], {
      x: 0.5, y: 1.6, w: 5.8, h: 4.6, showLegend: true, showLegendTitle: false,
      showPercent: true, showValue: false, chartColors: ["10B981", "F59E0B"],
      dataBorder: { color: "FFFFFF", pt: 2 }, legendPos: "b",
    });
  }
  recSlide.addText(
    `Total: ${stats.totalSelos} | Confirmados: ${stats.confirmados} (${stats.pctConfirmados}%) | Pendentes: ${stats.pendentes} (${stats.pctPendentes}%) | Taxa: ${stats.taxaReconciliacao}%`,
    { x: 7, y: 2, w: 5.83, h: 4, fontSize: 13, color: DARK, fontFace: FONT, valign: "top" }
  );

  if (!compact) {
  const pendSlide = addSigmaContentSlide(state, "4. Análise das Pendências");
  pendSlide.addTable(pendingByAgeTable(stats), {
    x: 0.5, y: 1.4, w: 12.33, fontSize: 11,
    headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 }, colW: [6, 3, 3.33],
  });

  const intSlide = addSigmaContentSlide(state, "5. Integridade e Qualidade dos Dados");
  intSlide.addTable([
    ["Ocorrência", "Registos / Ocorrências"],
    ["QR Codes não cadastrados", stats.qrNaoCadastrados],
    ["Duplicados (ocorrências)", stats.duplicadosOcorrencias],
    ["Registos afectados por duplicação", stats.duplicadosRegistos],
    ["Registos sem validação", stats.semValidacao],
    ["Divergências registadas", stats.divergencesTotal],
    ["Divergência de integridade", stats.integridadeOk ? "0" : Math.abs(stats.divergenciaIntegridade)],
  ], {
    x: 0.5, y: 1.4, w: 12.33, fontSize: 11,
    headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 }, colW: [8.33, 4],
  });

  const valSlide = addSigmaContentSlide(state, "6. Desempenho das Validações");
  const evol = stats.validationsByDay.filter(d => d.validacoes > 0);
  if (evol.length > 1) {
    valSlide.addChart(state.pptx.ChartType.bar, [{
      name: "Validações", labels: evol.map(d => d.name), values: evol.map(d => d.validacoes),
    }], {
      x: 0.5, y: 1.6, w: 12.33, h: 4.8, showLegend: false, chartColors: [PRIMARY],
      barDir: "col", dataBorder: { color: "FFFFFF", pt: 1 },
      valAxisMinVal: 0, showValue: true, dataLabelColor: DARK,
    });
  } else {
    valSlide.addText("Não existem validações suficientes no período para apresentar tendência.", {
      x: 0.5, y: 2, w: 12.33, h: 2, fontSize: 14, color: DARK, fontFace: FONT, align: "center",
    });
  }

  const corrSlide = addSigmaContentSlide(state, "7. Análise por Corredor e Terminal");
  corrSlide.addTable(corridorTable(stats), {
    x: 0.5, y: 1.4, w: 12.33, fontSize: 10,
    headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 }, colW: [3.33, 2, 2.5, 2.5, 2],
  });

  const riskSlide = addSigmaContentSlide(state, "8. Riscos Operacionais");
  const riskItems = [];
  if (stats.alerta90 > 0) riskItems.push(`• ${stats.alerta90} selo(s) sem validação há 90+ dias (investigação prioritária).`);
  if (stats.alerta75 > 0) riskItems.push(`• ${stats.alerta75} selo(s) pendentes há 75+ dias.`);
  if (stats.qrNaoCadastrados > 0) riskItems.push(`• ${stats.qrNaoCadastrados} QR Code(s) sem correspondência.`);
  if (stats.duplicadosOcorrencias > 0) riskItems.push(`• ${stats.duplicadosOcorrencias} ocorrência(s) de duplicação (${stats.duplicadosRegistos} registos).`);
  if (stats.divergencesTotal > 0) riskItems.push(`• ${stats.divergencesTotal} divergência(s) registada(s).`);
  if (!stats.integridadeOk) riskItems.push(`• Divergência de integridade de ${Math.abs(stats.divergenciaIntegridade)}.`);
  riskSlide.addText(riskItems.length ? riskItems.join("\n") : "Não foram identificados riscos operacionais relevantes.", {
    x: 0.5, y: 1.5, w: 12.33, h: 5, fontSize: 13, color: DARK, fontFace: FONT, valign: "top", lineSpacingMultiple: 1.4,
  });

  const plan = buildActionPlan(stats);
  const planSlide = addSigmaContentSlide(state, "9. Plano de Acção Recomendado");
  if (plan.length > 0) {
    planSlide.addTable(actionPlanTable(plan), {
      x: 0.5, y: 1.4, w: 12.33, fontSize: 9,
      headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
      border: { type: "solid", color: BORDER, pt: 1 },
      colW: [3, 2.5, 3, 1.2, 1.83, 1, 0.8],
    });
  } else {
    planSlide.addText("Não há acções prioritárias recomendadas com base nas ocorrências actuais.", {
      x: 0.5, y: 2, w: 12.33, h: 2, fontSize: 14, color: DARK, fontFace: FONT, align: "center",
    });
  }
  } // fim do bloco não-compacto

  const concSlide = addSigmaContentSlide(state, "10. Conclusão Executiva");
  concSlide.addText(buildExecutiveConclusion(stats), {
    x: 0.5, y: 1.5, w: 12.33, h: 4, fontSize: 15, color: DARK, fontFace: FONT, valign: "top", lineSpacingMultiple: 1.4,
  });

  addSigmaClosing(state);
  const suffix = compact ? "_Resumo" : "_Completo";
  const filename = `Relatorio_Reconciliacao_Selos${suffix}_${new Date().toISOString().split("T")[0]}.pptx`;
  return saveSigmaPpt(state, filename);
}

// ===================== PDF =====================
export function exportReconciliationPdf(ctx) {
  const stats = ctx.stats;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210, pageH = 297, margin = 18;
  let y = 0;
  const meta = metaFromContext(ctx);
  const rgb = hexToRgb(BLUE);

  // Capa
  doc.setFillColor(...rgb);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28); doc.setFont("helvetica", "bold");
  doc.text("SIGMA-MECTS, SA", pageW / 2, 80, { align: "center" });
  doc.setFontSize(16); doc.setFont("helvetica", "normal");
  doc.text("Relatório de Reconciliação Avançada", pageW / 2, 100, { align: "center" });
  doc.text("de Selos e Gestão de Activos", pageW / 2, 108, { align: "center" });
  doc.setFontSize(12);
  doc.text(meta.periodLabel, pageW / 2, 125, { align: "center" });
  doc.text(meta.periodRange, pageW / 2, 133, { align: "center" });
  doc.text(`Gerado em: ${meta.generatedAt}`, pageW / 2, 150, { align: "center" });
  doc.text(`Responsável: ${meta.generatedBy}`, pageW / 2, 158, { align: "center" });

  const addSection = (title, buildBody) => {
    doc.addPage();
    doc.setTextColor(0, 0, 0);
    y = margin;
    doc.setFontSize(14); doc.setFont("helvetica", "bold");
    doc.setTextColor(...rgb);
    doc.text(title, margin, y); y += 8;
    doc.setDrawColor(...rgb); doc.line(margin, y, pageW - margin, y); y += 5;
    doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.setTextColor(40, 40, 40);
    buildBody();
  };

  const addTable = (rows, colW) => {
    const totalW = colW.reduce((a, b) => a + b, 0);
    const scale = (pageW - 2 * margin) / totalW;
    rows.forEach((row, ri) => {
      if (y > pageH - margin - 8) { doc.addPage(); y = margin; }
      let x = margin;
      const isHeader = ri === 0;
      doc.setFont("helvetica", isHeader ? "bold" : "normal");
      doc.setFontSize(isHeader ? 9 : 8);
      if (isHeader) { doc.setFillColor(...rgb); doc.rect(margin, y - 3.5, pageW - 2 * margin, 6, "F"); }
      row.forEach((cell, ci) => {
        const w = colW[ci] * scale;
        const txt = String(cell ?? "");
        if (isHeader) doc.setTextColor(255, 255, 255);
        else doc.setTextColor(40, 40, 40);
        doc.text(txt.slice(0, Math.floor(w / 1.6)), x + 1, y, { maxWidth: w - 2 });
        x += w;
      });
      if (isHeader) { y += 6; doc.setTextColor(40, 40, 40); }
      else y += 5;
      doc.setDrawColor(220, 220, 220); doc.line(margin, y - 1, pageW - margin, y - 1);
    });
    y += 3;
  };

  addSection("1. Sumário Executivo", () => {
    const lines = doc.splitTextToSize(buildExecutiveSummary(stats, ctx.filters), pageW - 2 * margin);
    doc.text(lines, margin, y);
  });

  addSection("2. Indicadores Gerais", () => addTable(indicatorsTable(stats), [4, 2, 2, 3, 3.5]));

  addSection("3. Análise da Reconciliação", () => {
    const lines = doc.splitTextToSize(
      `Total de selos abrangidos: ${stats.totalSelos}. Confirmados: ${stats.confirmados} (${stats.pctConfirmados}%). ` +
      `Pendentes: ${stats.pendentes} (${stats.pctPendentes}%). Taxa de reconciliação: ${stats.taxaReconciliacao}%.`,
      pageW - 2 * margin
    );
    doc.text(lines, margin, y); y += 6;
    addTable(corridorTable(stats), [4, 2, 2.5, 2.5, 3]);
  });

  addSection("4. Análise das Pendências", () => addTable(pendingByAgeTable(stats), [6, 3, 3]));

  addSection("5. Integridade e Qualidade dos Dados", () => {
    addTable([
      ["Ocorrência", "Registos / Ocorrências"],
      ["QR Codes não cadastrados", stats.qrNaoCadastrados],
      ["Duplicados (ocorrências)", stats.duplicadosOcorrencias],
      ["Registos afectados por duplicação", stats.duplicadosRegistos],
      ["Registos sem validação", stats.semValidacao],
      ["Divergências registadas", stats.divergencesTotal],
      ["Divergência de integridade", stats.integridadeOk ? "0" : Math.abs(stats.divergenciaIntegridade)],
    ], [9, 3.33]);
  });

  addSection("6. Desempenho das Validações", () => {
    const lines = doc.splitTextToSize(
      `Validações diárias (${stats.selectedDay}): ${stats.validacoesDiarias}. ` +
      `Validações gerais no período: ${stats.validacoesGerais}. ` +
      `Selos únicos validados: ${stats.uniqueValidated} (taxa de validação ${stats.taxaValidacao}%).`,
      pageW - 2 * margin
    );
    doc.text(lines, margin, y); y += 8;
    const evol = stats.validationsByDay.filter(d => d.validacoes > 0);
    if (evol.length) addTable([["Data", "Validações", "Selos únicos"], ...evol.map(d => [d.date, d.validacoes, d.unicos])], [5, 3, 3]);
    else doc.text("Sem validações no período.", margin, y);
  });

  addSection("7. Análise por Corredor e Terminal", () => {
    addTable(corridorTable(stats), [4, 2, 2.5, 2.5, 3]);
    y += 4;
    addTable(terminalTable(stats), [5, 2, 2.5, 2.5, 3]);
  });

  addSection("8. Riscos Operacionais", () => {
    const items = [];
    if (stats.alerta90 > 0) items.push(`• ${stats.alerta90} selo(s) sem validação há 90+ dias — investigação prioritária.`);
    if (stats.alerta75 > 0) items.push(`• ${stats.alerta75} selo(s) pendentes há 75+ dias.`);
    if (stats.qrNaoCadastrados > 0) items.push(`• ${stats.qrNaoCadastrados} QR Code(s) sem correspondência.`);
    if (stats.duplicadosOcorrencias > 0) items.push(`• ${stats.duplicadosOcorrencias} ocorrência(s) de duplicação (${stats.duplicadosRegistos} registos).`);
    if (stats.divergencesTotal > 0) items.push(`• ${stats.divergencesTotal} divergência(s) registada(s).`);
    if (!stats.integridadeOk) items.push(`• Divergência de integridade de ${Math.abs(stats.divergenciaIntegridade)}.`);
    if (items.length === 0) doc.text("Não foram identificados riscos operacionais relevantes.", margin, y);
    else items.forEach(it => { doc.text(doc.splitTextToSize(it, pageW - 2 * margin), margin, y); y += 6; });
  });

  addSection("9. Plano de Acção Recomendado", () => {
    const plan = buildActionPlan(stats);
    if (plan.length === 0) { doc.text("Não há acções prioritárias recomendadas.", margin, y); return; }
    addTable(actionPlanTable(plan), [3.5, 2.5, 3, 1.2, 2, 1, 1]);
  });

  addSection("10. Conclusão Executiva", () => {
    const lines = doc.splitTextToSize(buildExecutiveConclusion(stats), pageW - 2 * margin);
    doc.text(lines, margin, y);
  });

  addSection("11. Anexo Operacional", () => addTable(annexTable(ctx), [2.5, 2.5, 1.8, 1.8, 1.8, 2.5, 1.8, 1.8, 2.5, 1]));

  // Numeração de páginas + rodapé institucional
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(120, 120, 120);
    doc.text(`SIGMA-MECTS, SA — Relatório de Reconciliação · Página ${i}/${total} · ${meta.generatedAt}`, pageW / 2, pageH - 8, { align: "center" });
  }

  doc.save(`Relatorio_Reconciliacao_Selos_${new Date().toISOString().split("T")[0]}.pdf`);
}

// ===================== EXCEL =====================
export function exportReconciliationExcel(ctx) {
  const stats = ctx.stats;
  const wb = XLSX.utils.book_new();
  const meta = metaFromContext(ctx);

  const cover = [
    ["SIGMA-MECTS, SA"],
    ["Relatório de Reconciliação Avançada de Selos e Gestão de Activos"],
    [meta.periodLabel],
    [meta.periodRange],
    [`Gerado em: ${meta.generatedAt}`],
    [`Responsável: ${meta.generatedBy}`],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cover), "Capa");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(indicatorsTable(stats)), "Indicadores");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(corridorTable(stats)), "Reconciliação");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(pendingByAgeTable(stats)), "Pendências");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(validationsTable(stats, ctx.validations || [])), "Validações");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(divergencesTable(stats)), "Divergências");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(terminalTable(stats)), "Por Terminal");

  const plan = buildActionPlan(stats);
  if (plan.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(actionPlanTable(plan)), "Plano de Acção");
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(annexTable(ctx)), "Anexo Operacional");

  XLSX.writeFile(wb, `Relatorio_Reconciliacao_Selos_${new Date().toISOString().split("T")[0]}.xlsx`);
}

// ===================== WORD (.docx) =====================
const SIGMA_SIGNATURE_WORD = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";

function wordHeading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({
    heading: level,
    children: [new TextRun({ text, bold: true, color: WORD_BLUE, size: level === HeadingLevel.HEADING_1 ? 28 : 22 })],
    spacing: { after: 120, before: 200 },
  });
}

function wordDataTable(rows) {
  const headerCells = rows[0].map((h) => new TableCell({
    shading: { type: ShadingType.CLEAR, fill: WORD_BLUE },
    children: [new Paragraph({ children: [new TextRun({ text: String(h ?? ""), bold: true, color: "FFFFFF", size: 18 })] })],
  }));
  const headerRow = new TableRow({ tableHeader: true, children: headerCells });
  const bodyRows = rows.slice(1).map((row, idx) => new TableRow({
    children: row.map((cell) => new TableCell({
      shading: idx % 2 === 0 ? { type: ShadingType.CLEAR, fill: WORD_LIGHT_BG } : undefined,
      children: [new Paragraph({ children: [new TextRun({ text: String(cell ?? ""), size: 18 })] })],
    })),
  }));
  return new Table({ rows: [headerRow, ...bodyRows], width: { size: 100, type: WidthType.PERCENTAGE } });
}

function wordParagraph(text) {
  return new Paragraph({
    children: [new TextRun({ text, size: 20, color: "334155" })],
    spacing: { after: 120, line: 320 },
  });
}

function wordBullet(text) {
  return new Paragraph({
    bullet: { level: 0 },
    children: [new TextRun({ text, size: 20, color: "334155" })],
    spacing: { after: 60 },
  });
}

export async function exportReconciliationWord(ctx) {
  const stats = ctx.stats;
  const meta = metaFromContext(ctx);
  const children = [];

  // ── Capa ──
  children.push(new Paragraph({ children: [], spacing: { before: 2400 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "SIGMA-MECTS, SA", bold: true, size: 52, color: WORD_BLUE })],
    spacing: { after: 120 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Sistema Integrado de Gestão e Manutenção", size: 24, color: WORD_SLATE })],
    spacing: { after: 240 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.reportTitle, bold: true, size: 36, color: WORD_BLUE })],
    spacing: { after: 100 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.periodLabel, size: 24, color: WORD_SLATE })],
    spacing: { after: 60 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: meta.periodRange, size: 22, color: WORD_SLATE })],
    spacing: { after: 60 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Site / Região: ${meta.contextLabel}`, size: 20, color: WORD_SLATE })],
    spacing: { after: 240 },
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Data de geração: ${meta.generatedAt}`, size: 18, color: WORD_SLATE })],
  }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: `Responsável: ${meta.generatedBy}`, size: 18, color: WORD_SLATE })],
  }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── 1. Sumário Executivo ──
  children.push(wordHeading("1. Sumário Executivo"));
  buildExecutiveSummary(stats, ctx.filters).split("\n").forEach((line) => {
    if (line.trim()) children.push(wordParagraph(line));
  });

  // ── 2. Indicadores Gerais ──
  children.push(wordHeading("2. Indicadores Gerais"));
  children.push(wordDataTable(indicatorsTable(stats)));

  // ── 3. Análise da Reconciliação ──
  children.push(wordHeading("3. Análise da Reconciliação"));
  children.push(wordParagraph(
    `Total de selos abrangidos: ${stats.totalSelos}. Confirmados: ${stats.confirmados} (${stats.pctConfirmados}%). ` +
    `Pendentes: ${stats.pendentes} (${stats.pctPendentes}%). Taxa de reconciliação: ${stats.taxaReconciliacao}%.`
  ));
  children.push(wordDataTable(corridorTable(stats)));

  // ── 4. Análise das Pendências ──
  children.push(wordHeading("4. Análise das Pendências"));
  children.push(wordDataTable(pendingByAgeTable(stats)));

  // ── 5. Integridade e Qualidade dos Dados ──
  children.push(wordHeading("5. Integridade e Qualidade dos Dados"));
  children.push(wordDataTable([
    ["Ocorrência", "Registos / Ocorrências"],
    ["QR Codes não cadastrados", stats.qrNaoCadastrados],
    ["Duplicados (ocorrências)", stats.duplicadosOcorrencias],
    ["Registos afectados por duplicação", stats.duplicadosRegistos],
    ["Registos sem validação", stats.semValidacao],
    ["Divergências registadas", stats.divergencesTotal],
    ["Divergência de integridade", stats.integridadeOk ? "0" : Math.abs(stats.divergenciaIntegridade)],
  ]));

  // ── 6. Desempenho das Validações ──
  children.push(wordHeading("6. Desempenho das Validações"));
  children.push(wordParagraph(
    `Validações diárias (${stats.selectedDay}): ${stats.validacoesDiarias}. ` +
    `Validações gerais no período: ${stats.validacoesGerais}. ` +
    `Selos únicos validados: ${stats.uniqueValidated} (taxa de validação ${stats.taxaValidacao}%).`
  ));
  const evol = stats.validationsByDay.filter((d) => d.validacoes > 0);
  if (evol.length) {
    children.push(wordDataTable([["Data", "Validações", "Selos únicos"], ...evol.map((d) => [d.date, d.validacoes, d.unicos])]));
  } else {
    children.push(wordParagraph("Sem validações registadas no período."));
  }

  // ── 7. Análise por Corredor e Terminal ──
  children.push(wordHeading("7. Análise por Corredor e Terminal"));
  children.push(wordDataTable(corridorTable(stats)));
  children.push(new Paragraph({ children: [], spacing: { after: 120 } }));
  children.push(wordDataTable(terminalTable(stats)));

  // ── 8. Riscos Operacionais ──
  children.push(wordHeading("8. Riscos Operacionais"));
  const riskItems = [];
  if (stats.alerta90 > 0) riskItems.push(`${stats.alerta90} selo(s) sem validação há 90+ dias — investigação prioritária.`);
  if (stats.alerta75 > 0) riskItems.push(`${stats.alerta75} selo(s) pendentes há 75+ dias.`);
  if (stats.qrNaoCadastrados > 0) riskItems.push(`${stats.qrNaoCadastrados} QR Code(s) sem correspondência.`);
  if (stats.duplicadosOcorrencias > 0) riskItems.push(`${stats.duplicadosOcorrencias} ocorrência(s) de duplicação (${stats.duplicadosRegistos} registos).`);
  if (stats.divergencesTotal > 0) riskItems.push(`${stats.divergencesTotal} divergência(s) registada(s).`);
  if (!stats.integridadeOk) riskItems.push(`Divergência de integridade de ${Math.abs(stats.divergenciaIntegridade)}.`);
  if (riskItems.length === 0) children.push(wordParagraph("Não foram identificados riscos operacionais relevantes."));
  else riskItems.forEach((it) => children.push(wordBullet(it)));

  // ── 9. Plano de Acção Recomendado ──
  children.push(wordHeading("9. Plano de Acção Recomendado"));
  const plan = buildActionPlan(stats);
  if (plan.length === 0) children.push(wordParagraph("Não há acções prioritárias recomendadas com base nas ocorrências actuais."));
  else children.push(wordDataTable(actionPlanTable(plan)));

  // ── 10. Conclusão Executiva ──
  children.push(wordHeading("10. Conclusão Executiva"));
  buildExecutiveConclusion(stats).split("\n").forEach((line) => {
    if (line.trim()) children.push(wordParagraph(line));
  });

  // ── 11. Anexo Operacional ──
  children.push(wordHeading("11. Anexo Operacional"));
  children.push(wordDataTable(annexTable(ctx)));

  // ── Assinatura institucional ──
  children.push(new Paragraph({ children: [], spacing: { before: 400 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: SIGMA_SIGNATURE_WORD, bold: true, size: 20, color: WORD_BLUE })],
    spacing: { before: 200 },
  }));

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Relatorio_Reconciliacao_Selos_${new Date().toISOString().split("T")[0]}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}